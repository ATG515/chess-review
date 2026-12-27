import type { GameId } from "@/core";
import { LocalProgress, StoreName } from "./local";
import { mergeAnalysis, mergeGame, mergeItem } from "./merge";
import { PAGE_SIZE, RemoteProgress } from "./remote";
import { StoredAnalysis, StoredItem } from "./types";

/** Games or analyses sent or fetched in one request. */
const PER_REQUEST = 50;
const ITEMS_PER_REQUEST = 500;

/**
 * Two devices can save at the same moment and finish in the other order, so
 * reading starts a little before the last change seen. Versions this browser
 * already has are skipped, so the overlap costs almost nothing.
 */
const OVERLAP_MS = 60_000;

interface SyncJob {
  local: LocalProgress;
  remote: RemoteProgress;
  /** Stops the sync before it next touches the account or the browser. */
  signal: AbortSignal;
  /** Called with the games whose record or analysis arrived. */
  onGames: (ids: GameId[]) => void;
  /** Called with the settings and other items that arrived. */
  onItems?: (items: StoredItem[]) => void;
}

/**
 * Sends this browser's unsaved changes to the account, then fetches what other
 * devices changed. It can stop at any point and be run again.
 */
export const sync = async (job: SyncJob) => {
  await sendGames(job);
  await sendAnalyses(job);
  await sendItems(job);
  await fetchGames(job);
  await fetchAnalyses(job);
  await fetchItems(job);
};

const chunk = <T>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  );

const analysisKey = ({
  gameId,
  preset,
}: Pick<StoredAnalysis, "gameId" | "preset">) => `${preset} ${gameId}`;

/** Clears the unsaved mark, unless the record changed again meanwhile. */
const settle =
  <T extends { dirty?: string; syncedAt?: string }>(
    syncedAt: (value: T) => string | undefined
  ) =>
  (current: T | undefined, sent: T): T | undefined => {
    if (!current || current.dirty !== sent.dirty) return undefined;
    const settled = { ...current, syncedAt: syncedAt(sent) };
    delete settled.dirty;
    return settled;
  };

const sendGames = async ({ local, remote, signal }: SyncJob) => {
  // Newest first, so the games that matter most are safe soonest.
  const newest = (await local.unsaved("games")).sort((a, b) =>
    (b.game?.endedAt ?? "").localeCompare(a.game?.endedAt ?? "")
  );

  for (const batch of chunk(newest, PER_REQUEST)) {
    signal.throwIfAborted();
    const saved = await remote.saveGames(batch);
    signal.throwIfAborted();
    const versions = new Map(saved.map((row) => [row.id, row.syncedAt]));
    await local.merge(
      "games",
      batch,
      settle((game) => versions.get(game.id))
    );
  }
};

const sendAnalyses = async ({ local, remote, signal }: SyncJob) => {
  // The account drops an analysis without its game. A game that only just
  // became unsaved goes with the next sync, and its analysis waits for it.
  const waiting = new Set((await local.unsaved("games")).map(({ id }) => id));
  const ready = (await local.unsaved("analyses")).filter(
    ({ gameId }) => !waiting.has(gameId)
  );
  for (const batch of chunk(ready, PER_REQUEST)) {
    signal.throwIfAborted();
    const saved = await remote.saveAnalyses(batch);
    signal.throwIfAborted();
    const versions = new Map(
      saved.map((row) => [analysisKey(row), row.syncedAt])
    );
    await local.merge(
      "analyses",
      batch,
      settle((entry) => versions.get(analysisKey(entry)))
    );
  }
};

const sendItems = async ({ local, remote, signal }: SyncJob) => {
  for (const batch of chunk(await local.unsaved("items"), ITEMS_PER_REQUEST)) {
    signal.throwIfAborted();
    await remote.saveItems(batch);
    signal.throwIfAborted();
    await local.merge(
      "items",
      batch,
      settle(() => undefined)
    );
  }
};

const fetchGames = (job: SyncJob) =>
  eachPage(
    job,
    "games",
    (since) => job.remote.changedGames(since),
    async (page) => {
      const { local, remote, signal } = job;
      const have = new Map(
        (await local.games()).map((game) => [game.id, game.syncedAt])
      );
      const wanted = page.filter((row) => have.get(row.id) !== row.syncedAt);

      for (const batch of chunk(wanted, PER_REQUEST)) {
        signal.throwIfAborted();
        const games = await remote.games(batch.map((row) => row.id));
        signal.throwIfAborted();
        const written = await local.merge("games", games, mergeGame);
        job.onGames(written.map((game) => game.id));
      }
    }
  );

const fetchAnalyses = (job: SyncJob) =>
  eachPage(
    job,
    "analyses",
    (since) => job.remote.changedAnalyses(since),
    async (page) => {
      const { local, remote, signal } = job;
      const wanted = [];
      for (const row of page) {
        const have = await local.get("analyses", [row.gameId, row.preset]);
        if (have?.syncedAt !== row.syncedAt) wanted.push(row);
      }

      for (const preset of ["quick", "standard"] as const) {
        const ids = wanted
          .filter((row) => row.preset === preset)
          .map((row) => row.gameId);
        for (const batch of chunk(ids, PER_REQUEST)) {
          signal.throwIfAborted();
          const analyses = await remote.analyses(preset, batch);
          signal.throwIfAborted();
          const written = await local.merge(
            "analyses",
            analyses,
            mergeAnalysis
          );
          job.onGames(written.map((entry) => entry.gameId));
        }
      }
    }
  );

const fetchItems = (job: SyncJob) =>
  eachPage(
    job,
    "items",
    (since) => job.remote.changedItems(since),
    async (page) => {
      const have = new Map<string, string | undefined>();
      for (const { kind, id } of page) {
        const item = await job.local.get("items", [kind, id]);
        have.set(`${kind} ${id}`, item?.syncedAt);
      }
      const written = await job.local.merge("items", page, mergeItem);
      // Reading overlaps a little, so some of these were here already.
      const arrived = written.filter(
        ({ kind, id, syncedAt }) => have.get(`${kind} ${id}`) !== syncedAt
      );
      if (arrived.length) job.onItems?.(arrived);
    }
  );

/** Reads every change since last time, remembering how far it got. */
const eachPage = async <T extends { syncedAt?: string }>(
  { local, signal }: SyncJob,
  store: StoreName,
  read: (since?: string) => Promise<T[]>,
  apply: (page: T[]) => Promise<unknown>
) => {
  const cursor = await local.cursor(store);
  let since = cursor && new Date(Date.parse(cursor) - OVERLAP_MS).toISOString();

  for (;;) {
    signal.throwIfAborted();
    const page = await read(since);
    signal.throwIfAborted();
    await apply(page);
    signal.throwIfAborted();

    const last = page.at(-1)?.syncedAt;
    if (last) await local.setCursor(store, last);
    // The next page starts at the instant this one ended, so nothing changed
    // at that same instant is missed.
    if (page.length < PAGE_SIZE || last === since) return;
    since = last;
  }
};
