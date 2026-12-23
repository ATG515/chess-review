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
  account?: ChessAccount;
  /** Games this account has so far. */
  collected: number;
  /** At most 40 games are checked, so this can be less than `collected`. */
  toCheck: number;
  checked: number;
  /** With "not-answering": when asking again can work, since 1970. */
  retryAt?: number;
  /** How the last question to the site went. A new object each time. */
  lastUpdate?: {
    newGames: number;
    answered: boolean;
    /** When the site made its list of games, if it says (ISO 8601). */
    listedAt?: string;
  };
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
/** Some people play thousands a year. More than this makes the app slow. */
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
 * Downloads a player's games, saves them and checks them with the engine. It
 * belongs to the app, not to a screen, so it carries on while people look
 * around. Everything is saved as it comes: closing the page loses one game's
 * check at most.
 */
export class GameChecks {
  private state = IDLE;
  private readonly listeners = new Set<() => void>();
  private running?: AbortController;
  /** Getting the older games, once the newest are checked. */
  private loadingOlder?: AbortController;
  /** Where the site stopped answering. */
  private unfinished?: FoundPlayer;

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
   * screen opens. Pass `found` when the player was only just looked up, to save
   * asking the site again. `refresh` asks however short ago the last time was.
   */
  start(
    account: ChessAccount,
    { found, refresh = false }: { found?: FoundPlayer; refresh?: boolean } = {}
  ) {
    const same = isSame(account, this.state.account);
    if (this.running && same) return;
    if (!same) {
      this.stop();
      this.unfinished = undefined;
    }

    const running = new AbortController();
    this.running = running;
    // "done" stays until there is something new, so that Home doesn't flicker.
    const isDone = same && this.state.phase === "done";
    this.setState({
      ...(isDone ? {} : { phase: "idle" }),
      account,
      retryAt: undefined,
    });
    void this.run(account, found ?? this.unfinished, refresh, running.signal)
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
    this.unfinished = undefined;
    this.state = IDLE;
    this.setState({});
  }

  private setState(change: Partial<GameChecksState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }

  private async run(
    account: ChessAccount,
    found: FoundPlayer | undefined,
    refresh: boolean,
    signal: AbortSignal
  ) {
    const complete = await this.collect(account, found, refresh, signal);
    signal.throwIfAborted();
    if (!complete) return;

    try {
      await this.checkAndMeasure(account, signal);
    } finally {
      // Not part of this job, so that "Get new games" doesn't wait for it.
      if (!signal.aborted) void this.loadOlder(account).catch(console.error);
    }
  }

  private async checkAndMeasure(account: ChessAccount, signal: AbortSignal) {
    const games = pickGames(await this.parts.progress.listGames({ account }));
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
  private async loadOlder(account: ChessAccount) {
    if (this.loadingOlder) return;
    const loading = new AbortController();
    this.loadingOlder = loading;
    const { signal } = loading;
    const { progress, loadGames } = this.parts;
    const note = getOlderNote(account);
    let isNew = false;

    try {
      let next = (await progress.getNote(note)) as GamesCursor | undefined;
      if (!next || next === ALL_LOADED) return;
      const saved = await progress.listGames({ account });
      const ids = new Set(saved.map(({ id }) => id));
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
          games.length < result.games.length || ids.size >= MOST_SAVED_GAMES;
        next = (isEnough ? null : result.next) ?? (ALL_LOADED as GamesCursor);
        await progress.saveNote(note, next);
        if (result.status === "not-answering") break;
      }
    } catch (error) {
      if (!signal.aborted) throw error;
    } finally {
      if (this.loadingOlder === loading) this.loadingOlder = undefined;
    }
    // With few new games, some of the older ones are among those to check.
    if (isNew && !signal.aborted && this.state.phase === "done") {
      this.start(account);
    }
  }

  /** False if the site stopped answering before there was enough to go on. */
  private async collect(
    account: ChessAccount,
    found: FoundPlayer | undefined,
    refresh: boolean,
    signal: AbortSignal
  ): Promise<boolean> {
    const { progress } = this.parts;
    const now = this.parts.now ?? Date.now;
    const setting = `collected:${account.site}:${account.username.toLowerCase()}`;

    const saved = await progress.listGames({ account });
    const collectedAt = await progress.getSetting<string>(setting);
    const olderNote = getOlderNote(account);
    const olderStart = await progress.getNote(olderNote);
    signal.throwIfAborted();
    this.setState({ collected: saved.length });
    if (
      !refresh &&
      olderStart &&
      collectedAt &&
      saved.length > 0 &&
      now() - Date.parse(collectedAt) < FRESH_MS
    ) {
      return true;
    }

    // An update of games that are already here happens quietly.
    const isFirst = !collectedAt || saved.length === 0;
    if (isFirst) this.setState({ phase: "collecting" });

    const stopped = (retryAt: number) => {
      this.setState({ lastUpdate: { newGames: 0, answered: false } });
      // An earlier download was complete, so there is enough to carry on.
      if (!isFirst) return true;
      this.setState({ phase: "not-answering", retryAt });
      return false;
    };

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
        this.setState({ lastUpdate: { newGames: 0, answered: true } });
        return true;
      }
      found = result;
      const { site, username } = result.player;
      await progress.saveChessAccount({
        site,
        username,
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
          this.setState({ collected: Math.max(saved.length, count) });
        }
      },
      signal,
    });
    signal.throwIfAborted();
    // The newest games come first. With only those saved, the next update would
    // start after them and never ask for the ones in between.
    if (isUpdate && result.status === "not-answering") {
      this.unfinished = undefined;
      return stopped(result.retryAt);
    }
    await progress.saveGames(result.games);
    const all = await progress.listGames({ account });
    signal.throwIfAborted();
    this.setState({ collected: all.length });

    if (result.status === "not-answering") {
      this.unfinished = result.next
        ? { player: found.player, start: result.next }
        : undefined;
      return stopped(result.retryAt);
    }
    this.unfinished = undefined;
    this.setState({
      lastUpdate: {
        newGames: all.length - saved.length,
        answered: true,
        listedAt: result.listedAt,
      },
    });
    // An update stops at the newest saved game, so what is older than that may
    // be missing: before this browser had the note, only 30 games were loaded.
    if (isFirst || !olderStart) {
      const start = isUpdate ? found.start : result.next;
      await progress.saveNote(olderNote, start ?? ALL_LOADED);
    }
    await progress.saveSetting(setting, startedAt);
    return true;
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

const getOlderNote = ({ site, username }: ChessAccount) =>
  `olderGames:${site}:${username.toLowerCase()}`;

const isSame = (a: ChessAccount, b: ChessAccount | undefined) =>
  a.site === b?.site && a.username.toLowerCase() === b.username.toLowerCase();
