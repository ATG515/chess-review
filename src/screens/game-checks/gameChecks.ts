import type {
  ChessAccount,
  GameAnalysis,
  GameRecord,
  PlayerProfile,
} from "@/core";
import type { analyseGame } from "@/lib/engine/analyseGame";
import type { UciEngine } from "@/lib/engine/uciEngine";
import type { findPlayer, GamesCursor, loadGames } from "@/lib/games";
import type { Progress } from "@/lib/progress";
import type { measureGames } from "@/lib/stats";
import { toAccountKey, toAccountsKey } from "../sites";
import { pickGames } from "./pickGames";

export type GameChecksPhase =
  /** Nothing started, or only just: what is saved is being read. */
  | "idle"
  /** Downloading. How many there will be isn't known yet. */
  | "collecting"
  | "checking"
  /** Every game is checked. Working out the patterns. */
  | "finishing"
  | "done"
  /** The chess site stopped. What it gave is saved. `start` carries on. */
  | "not-answering"
  /** The engine couldn't run, or the browser couldn't save. */
  | "failed";

export interface GameChecksState {
  phase: GameChecksPhase;
  /** Whose games this is about. */
  accounts?: ChessAccount[];
  /** Games these accounts have so far. */
  collected: number;
  /** At most 40 games are checked, so this can be less than `collected`. */
  toCheck: number;
  checked: number;
  /** With "not-answering": when asking again can work, since 1970. */
  retryAt?: number;
  /** With "not-answering": which site. */
  stoppedSite?: Site;
  /** How the last question to the sites went. A new object each time. */
  lastUpdate?: Update;
}

interface Update {
  newGames: number;
  answered: boolean;
  /** The site that didn't answer, or the one `listedAt` is about. */
  site: Site;
  /** When the site made its list of games, if it says (ISO 8601). */
  listedAt?: string;
}

type Site = ChessAccount["site"];

/** What came of asking for one account's games. */
interface Collected {
  /** False if the site stopped before there was enough to go on. */
  isReady: boolean;
  /** Set when the site stopped. */
  retryAt?: number;
  /** Missing when there was no need to ask. */
  update?: Update;
}

/** What `findPlayer` answers for a player with games. */
export interface FoundPlayer {
  player: PlayerProfile;
  start: GamesCursor;
}

export interface GameChecksParts {
  findPlayer: typeof findPlayer;
  loadGames: typeof loadGames;
  progress: Pick<
    Progress,
    | "listGames"
    | "saveGames"
    | "getAnalysis"
    | "saveAnalysis"
    | "saveChessAccount"
    | "listChessAccounts"
    | "getSetting"
    | "saveSetting"
    | "saveOlderGames"
    | "getNote"
    | "saveNote"
  >;
  createEngine: () => Promise<Pick<UciEngine, "shutdown">>;
  analyseGame: (
    engine: UciEngine,
    game: GameRecord,
    options: Parameters<typeof analyseGame>[2]
  ) => Promise<GameAnalysis>;
  measureGames: typeof measureGames;
  /** How many engines to run side by side. */
  countEngines: () => number;
  now?: () => number;
}

/** Opening Home again within this time doesn't download anything. */
const FRESH_MS = 15 * 60 * 1000;
/** With fewer games than this, look further back than the newest one. */
const ENOUGH_GAMES = 30;
/** How far back the older games go. */
const OLDER_GAMES_MS = 365 * 24 * 60 * 60 * 1000;
/**
 * Some people play thousands a year. More than this makes the app slow, so
 * someone's accounts share it.
 */
const MOST_SAVED_GAMES = 3000;
/** In place of where the older games start, once they are all here. */
const ALL_LOADED = "all";

const IDLE: GameChecksState = {
  phase: "idle",
  collected: 0,
  toCheck: 0,
  checked: 0,
};

/**
 * Downloads a player's games, saves them and checks them with the engine. With
 * several accounts, it asks for one after the other and checks the newest games
 * of all of them together. It belongs to the app, not to a screen, so it carries on while people look
 * around. Everything is saved as it comes: closing the page loses one game's
 * check at most.
 */
export class GameChecks {
  private state = IDLE;
  private readonly listeners = new Set<() => void>();
  private running?: AbortController;
  /** Getting the older games, once the newest are checked. */
  private loadingOlder?: AbortController;
  /** Where the site stopped answering, by account. */
  private readonly unfinished = new Map<string, FoundPlayer>();

  constructor(private readonly parts: GameChecksParts) {}

  getState = () => this.state;

  /** Calls back when `getState()` changes. Returns a function to stop. */
  watch = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /**
   * Gets new games and checks what isn't checked yet. Safe to call every time a
   * screen opens. Pass `found` when a player was only just looked up, to save
   * asking the site again. `refresh` asks however short ago the last time was.
   */
  start(
    accounts: ChessAccount[],
    { found, refresh = false }: { found?: FoundPlayer; refresh?: boolean } = {}
  ) {
    const same =
      toAccountsKey(accounts) === toAccountsKey(this.state.accounts ?? []);
    if (this.running && same) return;
    if (!same) this.stop();

    const running = new AbortController();
    this.running = running;
    // "done" stays until there is something new, so that Home doesn't flicker.
    const isDone = same && this.state.phase === "done";
    this.setState({
      ...(isDone ? {} : { phase: "idle" }),
      accounts,
      retryAt: undefined,
      stoppedSite: undefined,
    });
    if (found) this.unfinished.set(toAccountKey(found.player), found);
    void this.run(accounts, refresh, running.signal)
      .catch((error: unknown) => {
        if (running.signal.aborted) return;
        console.error(error);
        this.setState({ phase: "failed" });
      })
      .finally(() => {
        if (this.running === running) this.running = undefined;
      });
  }

  /** Before logging out, deleting or removing an account. */
  stop() {
    this.running?.abort();
    this.running = undefined;
    this.loadingOlder?.abort();
    this.loadingOlder = undefined;
    this.unfinished.clear();
    this.state = IDLE;
    this.setState({});
  }

  private setState(change: Partial<GameChecksState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }

  private async run(
    accounts: ChessAccount[],
    refresh: boolean,
    signal: AbortSignal
  ) {
    const isReady = await this.collectAll(accounts, refresh, signal);
    signal.throwIfAborted();
    if (!isReady) return;

    try {
      await this.checkAndMeasure(accounts, signal);
    } finally {
      // Not part of this job, so that "Get new games" doesn't wait for it.
      if (!signal.aborted) void this.loadOlder(accounts).catch(console.error);
    }
  }

  private async checkAndMeasure(accounts: ChessAccount[], signal: AbortSignal) {
    const games = pickGames(await this.parts.progress.listGames({ accounts }));
    const analyses = await this.check(games, signal);
    signal.throwIfAborted();

    if (this.state.phase !== "done") this.setState({ phase: "finishing" });
    await this.parts.measureGames(analyses);
    signal.throwIfAborted();
    this.setState({ phase: "done" });
  }

  /**
   * Gets the rest of the last year, quietly and a page at a time. It remembers
   * how far it got, so closing the app or a site that stops answering only
   * means that it carries on next time.
   */
  private async loadOlder(accounts: ChessAccount[]) {
    if (this.loadingOlder) return;
    const loading = new AbortController();
    this.loadingOlder = loading;
    const { signal } = loading;
    const stopped = new Set<Site>();
    let isNew = false;

    try {
      for (const account of accounts) {
        if (stopped.has(account.site)) continue;
        const result = await this.loadOlderOf(account, signal);
        isNew ||= result.isNew;
        if (!result.answered) stopped.add(account.site);
      }
    } catch (error) {
      if (!signal.aborted) throw error;
    } finally {
      if (this.loadingOlder === loading) this.loadingOlder = undefined;
    }
    // With few new games, some of the older ones are among those to check.
    if (isNew && !signal.aborted && this.state.phase === "done") {
      this.start(accounts);
    }
  }

  private async loadOlderOf(account: ChessAccount, signal: AbortSignal) {
    const { progress, loadGames } = this.parts;
    const note = getOlderNote(account);
    let isNew = false;
    let next = (await progress.getNote(note)) as GamesCursor | undefined;
    if (!next || next === ALL_LOADED) return { isNew, answered: true };

    const saved = await progress.listGames({ account });
    const ids = new Set(saved.map(({ id }) => id));
    const linked = (await progress.listChessAccounts()).length;
    const mostGames = Math.floor(MOST_SAVED_GAMES / Math.max(1, linked));
    const now = (this.parts.now ?? Date.now)();
    const from = new Date(now - OLDER_GAMES_MS).toISOString();

    while (next !== ALL_LOADED) {
      signal.throwIfAborted();
      const result = await loadGames({ ...account, ratings: {} }, next, {
        minGames: 1,
        signal,
      });
      signal.throwIfAborted();
      const games = result.games.filter(({ endedAt }) => endedAt >= from);
      await progress.saveOlderGames(games);
      signal.throwIfAborted();
      isNew ||= games.some(({ id }) => !ids.has(id));
      games.forEach(({ id }) => ids.add(id));

      const isEnough =
        games.length < result.games.length || ids.size >= mostGames;
      next = (isEnough ? null : result.next) ?? (ALL_LOADED as GamesCursor);
      await progress.saveNote(note, next);
      if (result.status === "not-answering") return { isNew, answered: false };
    }
    return { isNew, answered: true };
  }

  /**
   * One account after the other, to go easy on the sites. False if there isn't
   * enough to go on. An account whose site stops doesn't hold up the others.
   */
  private async collectAll(
    accounts: ChessAccount[],
    refresh: boolean,
    signal: AbortSignal
  ): Promise<boolean> {
    const counts = new Map<ChessAccount, number>();
    const stopped = new Map<Site, number>();
    const updates: Update[] = [];
    let isReady = false;

    for (const account of accounts) {
      const result = await this.collect(account, {
        refresh,
        stoppedUntil: stopped.get(account.site),
        onCount: (count) => {
          counts.set(account, count);
          const collected = [...counts.values()].reduce((a, b) => a + b, 0);
          this.setState({ collected });
        },
        signal,
      });
      signal.throwIfAborted();
      isReady ||= result.isReady;
      if (result.retryAt !== undefined) {
        stopped.set(account.site, result.retryAt);
      }
      if (result.update) updates.push(result.update);
    }

    if (updates.length) this.setState({ lastUpdate: mergeUpdates(updates) });
    if (!isReady) {
      const [[stoppedSite, retryAt]] = stopped;
      this.setState({ phase: "not-answering", stoppedSite, retryAt });
    }
    return isReady;
  }

  private async collect(
    account: ChessAccount,
    {
      refresh,
      stoppedUntil,
      onCount,
      signal,
    }: {
      refresh: boolean;
      /** Set when the site has just stopped answering for another account. */
      stoppedUntil?: number;
      onCount: (games: number) => void;
      signal: AbortSignal;
    }
  ): Promise<Collected> {
    const { progress } = this.parts;
    const { site } = account;
    const key = toAccountKey(account);
    const now = this.parts.now ?? Date.now;
    const setting = `collected:${key}`;

    const saved = await progress.listGames({ account });
    const collectedAt = await progress.getSetting<string>(setting);
    const olderNote = getOlderNote(account);
    const olderStart = await progress.getNote(olderNote);
    signal.throwIfAborted();
    onCount(saved.length);
    if (
      !refresh &&
      olderStart &&
      collectedAt &&
      saved.length > 0 &&
      now() - Date.parse(collectedAt) < FRESH_MS
    ) {
      this.unfinished.delete(key);
      return { isReady: true };
    }

    // An update of games that are already here happens quietly.
    const isFirst = !collectedAt || saved.length === 0;
    if (isFirst) this.setState({ phase: "collecting" });

    const stopped = (retryAt: number): Collected => ({
      // An earlier download was complete, so there is enough to carry on.
      isReady: !isFirst,
      retryAt,
      update: { newGames: 0, answered: false, site },
    });
    if (stoppedUntil !== undefined) return stopped(stoppedUntil);

    let found = this.unfinished.get(key);
    if (!found) {
      const result = await this.parts.findPlayer(
        account.site,
        account.username,
        signal
      );
      signal.throwIfAborted();
      if (result.status === "not-answering") return stopped(result.retryAt);
      // The account was closed or has no games: go on with what is saved.
      if (result.status !== "found") {
        return {
          isReady: true,
          update: { newGames: 0, answered: true, site },
        };
      }
      found = result;
      await progress.saveChessAccount({
        site,
        username: result.player.username,
        profile: result.player,
      });
    }

    // Only the newer games, once the older ones are known to be here.
    const isUpdate = collectedAt && saved.length >= ENOUGH_GAMES;
    const startedAt = new Date(now()).toISOString();
    const result = await this.parts.loadGames(found.player, found.start, {
      since: isUpdate ? saved[0].endedAt : undefined,
      onProgress: (count) => {
        if (!signal.aborted && !isUpdate) {
          onCount(Math.max(saved.length, count));
        }
      },
      signal,
    });
    signal.throwIfAborted();
    // The newest games come first. With only those saved, the next update would
    // start after them and never ask for the ones in between.
    if (isUpdate && result.status === "not-answering") {
      this.unfinished.delete(key);
      return stopped(result.retryAt);
    }
    await progress.saveGames(result.games);
    const all = await progress.listGames({ account });
    signal.throwIfAborted();
    onCount(all.length);

    if (result.status === "not-answering") {
      if (result.next) {
        this.unfinished.set(key, { player: found.player, start: result.next });
      } else this.unfinished.delete(key);
      return stopped(result.retryAt);
    }
    this.unfinished.delete(key);
    // An update stops at the newest saved game, so what is older than that may
    // be missing: before this browser had the note, only 30 games were loaded.
    if (isFirst || !olderStart) {
      const start = isUpdate ? found.start : result.next;
      await progress.saveNote(olderNote, start ?? ALL_LOADED);
    }
    await progress.saveSetting(setting, startedAt);
    return {
      isReady: true,
      update: {
        newGames: all.length - saved.length,
        answered: true,
        site,
        listedAt: result.listedAt,
      },
    };
  }

  private async check(games: GameRecord[], signal: AbortSignal) {
    const { progress } = this.parts;
    const analyses: { game: GameRecord; analysis: GameAnalysis }[] = [];
    const queue: GameRecord[] = [];
    for (const game of games) {
      const analysis = await progress.getAnalysis(game.id, "quick");
      if (analysis) analyses.push({ game, analysis });
      else queue.push(game);
    }
    signal.throwIfAborted();
    this.setState({
      ...(queue.length || this.state.phase !== "done"
        ? { phase: "checking" }
        : {}),
      toCheck: games.length,
      checked: analyses.length,
    });
    if (!queue.length) return analyses;

    let failures = 0;
    const work = async () => {
      const engine = await this.parts.createEngine();
      const stop = () => engine.shutdown();
      signal.addEventListener("abort", stop);
      try {
        for (
          let game = queue.shift();
          game && !signal.aborted;
          game = queue.shift()
        ) {
          try {
            const analysis = await this.parts.analyseGame(
              engine as UciEngine,
              game,
              { preset: "quick" }
            );
            if (signal.aborted) return;
            analyses.push({ game, analysis });
            await progress.saveAnalysis(analysis);
          } catch (error) {
            if (signal.aborted) return;
            // One unreadable game shouldn't hold up the others.
            console.error(error);
            failures++;
          }
          if (signal.aborted) return;
          this.setState({ checked: this.state.checked + 1 });
        }
      } finally {
        signal.removeEventListener("abort", stop);
        engine.shutdown();
      }
    };

    const waiting = queue.length;
    const engines = Math.min(this.parts.countEngines(), waiting);
    const results = await Promise.allSettled(
      Array.from({ length: engines }, work)
    );
    signal.throwIfAborted();
    const broken = results.find((result) => result.status === "rejected");
    if (broken && queue.length) throw broken.reason;
    if (failures === waiting) throw new Error("No game could be checked");
    return analyses;
  }
}

const getOlderNote = (account: ChessAccount) =>
  `olderGames:${toAccountKey(account)}`;

/** The site to name is one that stopped, or else the one with the oldest list. */
const mergeUpdates = (updates: Update[]): Update => {
  const [worst] = [...updates].sort(
    (a, b) =>
      Number(a.answered) - Number(b.answered) ||
      (a.listedAt ?? "9").localeCompare(b.listedAt ?? "9")
  );
  const newGames = updates.reduce((sum, update) => sum + update.newGames, 0);
  return { ...worst, newGames };
};
