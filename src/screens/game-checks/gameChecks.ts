import type {
  ChessAccount,
  GameAnalysis,
  GameId,
  GameRecord,
  PlayerProfile,
  TimeClass,
} from "@/core";
import type { analyseGame } from "@/lib/engine/analyseGame";
import type { PositionEval } from "@/types/eval";
import type { UciEngine } from "@/lib/engine/uciEngine";
import type { findPlayer, GamesCursor, loadGames } from "@/lib/games";
import type { Progress } from "@/lib/progress";
import { GAMES_NEEDED, type measureGames } from "@/lib/stats";
import { toAccountKey, toAccountsKey } from "../sites";
import { isWithin } from "../period/period";
import { type Batch, getBatchSize } from "./batches";
import { MAIN_GAMES, pickMainGames, pickOtherGames } from "./pickGames";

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
  /** Only the games that Home is about, so it can be less than `collected`. */
  toCheck: number;
  checked: number;
  /** How many of them weren't checked when this check started. */
  queued?: number;
  /**
   * Whether these games were never all checked before. The newest are checked
   * first, so until then the oldest one is missing, also after a pause.
   */
  isFirst?: boolean;
  /** Whether they were checked before, less closely than the app does now. */
  isAgain?: boolean;
  /** During a big check: which games the statistics are from so far. */
  batch?: Batch;
  /** With "checking": how long the rest may take. Missing until it is known. */
  msLeft?: number;
  /** With "not-answering": when asking again can work, since 1970. */
  retryAt?: number;
  /** With "not-answering": which site. */
  stoppedSite?: Site;
  /** How the last question to the sites went. A new object each time. */
  lastUpdate?: Update;
  /** Asking during the checks went wrong on this device. New each time. */
  updateFailed?: object;
}

interface Update {
  newGames: number;
  answered: boolean;
  /** The site that didn't answer, or the one `listedAt` is about. */
  site: Site;
  /** When the site made its list of games, if it says (ISO 8601). */
  listedAt?: string;
  /** With `answered` false: when asking again can work, since 1970. */
  retryAt?: number;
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
  /** The newest games, when they are here already, and where the rest start. */
  loaded?: { games: GameRecord[]; next: GamesCursor | null };
}

export interface GameChecksParts {
  findPlayer: typeof findPlayer;
  loadGames: typeof loadGames;
  progress: Pick<
    Progress,
    | "listGames"
    | "saveGames"
    | "getAnalysis"
    | "hasOldAnalysis"
    | "saveAnalysis"
    | "saveChessAccount"
    | "listChessAccounts"
    | "getSetting"
    | "saveSetting"
    | "saveOlderGames"
    | "saveOlderAnalyses"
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
  /** When the games that the player wants start (ISO 8601), or "" for all. */
  getPeriodStart: () => Promise<string>;
  /** The kind of games that the player picked, or null for the most played. */
  getTimeClass: () => Promise<TimeClass | null>;
  /** How many engines to run side by side. */
  countEngines: () => number;
  now?: () => number;
}

/** Opening Home again within this time doesn't download anything. */
const FRESH_MS = 15 * 60 * 1000;
/**
 * An update asks for this much again. The site's lists aren't equally new, so a
 * game can turn up after one that was played later.
 */
const OVERLAP_MS = 2 * 24 * 60 * 60 * 1000;
/** With fewer games than this, look further back than the newest one. */
const ENOUGH_GAMES = 30;
/**
 * Some people have tens of thousands. More than this makes the app slow, so
 * someone's accounts share it.
 */
export const MOST_SAVED_GAMES = 3000;
/** How many of the games loaded before the job go into the account. */
const FOR_THE_ACCOUNT = 100;
/** Fewer than this say little about how long the rest takes. */
const GAMES_TO_TIME = 3;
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
 * several accounts, it asks for one after the other and checks the games of
 * all of them together. It belongs to the app, not to a screen, so it carries
 * on while people look around. Everything is saved as it comes: closing the
 * page loses the checks of a few games at most.
 */
export class GameChecks {
  private state = IDLE;
  private readonly listeners = new Set<() => void>();
  private running?: AbortController;
  /** Checking a few games of other kinds, after everything Home needs. */
  private background?: AbortController;
  /** Asking for new games while others are being checked. */
  private isAsking = false;
  /** How far the job is with asking for new games. */
  private asking?: "quietly" | "on-request" | "done";
  /** Where the site stopped answering, by account. */
  private readonly unfinished = new Map<string, FoundPlayer>();
  /**
   * When to ask a site for older games again. Without it, every visit to Home
   * would ask, and hide the patterns.
   */
  private readonly olderRetryAt = new Map<Site, number>();
  /** Not tried again until the app is reopened, for the same reason. */
  private readonly unreadable = new Set<GameId>();

  /** Whoever needs the engines more, while they do. */
  private readonly guests = new Set<object>();
  /** Opens when the first guest comes. */
  private interruption = createGate();
  /** Opens when the last guest leaves. */
  private freedom = createGate();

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
   * asking the site again. `refresh` asks however short ago the last time was,
   * and `lastUpdate` then says how it went. False if it can't, because the games
   * are only just being downloaded for the first time.
   */
  start(
    accounts: ChessAccount[],
    { found, refresh = false }: { found?: FoundPlayer; refresh?: boolean } = {}
  ): boolean {
    const same =
      toAccountsKey(accounts) === toAccountsKey(this.state.accounts ?? []);
    if (this.running && same) {
      if (!refresh || this.asking === "on-request") return true;
      if (this.asking === "done") {
        this.collectWhileChecking(accounts, this.running);
        return true;
      }
      if (this.state.phase === "collecting") return false;
      // A quiet update asks for less, or finds that it needn't ask at all.
      this.running.abort();
    }
    if (!same) this.stop();

    const running = new AbortController();
    this.running = running;
    this.asking = refresh ? "on-request" : "quietly";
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
    return true;
  }

  /**
   * Checking can take long, and nobody should have to wait for it to see the
   * game they just played. With a new game it starts again, newest first. What
   * is checked is saved, so it goes on where it was.
   */
  private collectWhileChecking(
    accounts: ChessAccount[],
    running: AbortController
  ) {
    const { phase, lastUpdate } = this.state;
    if (this.isAsking) return;
    this.isAsking = true;
    void this.collectAll(accounts, true, running.signal)
      .then(() => {
        if (this.running !== running) {
          // The checks ended in the meantime, without the new games.
          if (!this.running && !running.signal.aborted) this.start(accounts);
          return;
        }
        // Asking says so for an account that has no games yet.
        if (["collecting", "not-answering"].includes(this.state.phase)) {
          this.setState({ phase, retryAt: undefined, stoppedSite: undefined });
        }
        const update = this.state.lastUpdate;
        if (update === lastUpdate || !update?.newGames) return;
        running.abort();
        this.running = undefined;
        this.start(accounts);
      })
      .catch((error: unknown) => {
        if (running.signal.aborted) return;
        console.error(error);
        this.setState({ updateFailed: {} });
      })
      .finally(() => {
        this.isAsking = false;
      });
  }

  /** Before logging out, deleting or removing an account. */
  stop() {
    this.unfinished.clear();
    this.olderRetryAt.clear();
    this.unreadable.clear();
    this.abort();
  }

  /**
   * After the player picks another kind of games. What the sites answered still
   * holds, so they aren't asked again.
   */
  restart(accounts: ChessAccount[]) {
    this.abort();
    this.start(accounts);
  }

  private abort() {
    this.running?.abort();
    this.running = undefined;
    this.background?.abort();
    this.background = undefined;
    this.state = IDLE;
    this.setState({});
  }

  /**
   * Stops the engines while something the player waits for needs them, such as
   * the review of a game. Call the result to let them go on. What they had
   * read of a game is kept.
   */
  makeWay(): () => void {
    const guest = {};
    this.guests.add(guest);
    this.interruption.open();
    return () => {
      if (!this.guests.delete(guest) || this.guests.size) return;
      this.interruption = createGate();
      this.freedom.open();
      this.freedom = createGate();
    };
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
    this.asking = "done";

    const from = await this.parts.getPeriodStart();
    signal.throwIfAborted();
    await this.loadOlder(accounts, from, signal);
    const timeClass = await this.parts.getTimeClass();
    signal.throwIfAborted();
    await this.checkAndMeasure(accounts, from, timeClass, signal);
    this.checkOthers(accounts, from, timeClass);
  }

  private async checkAndMeasure(
    accounts: ChessAccount[],
    from: string,
    timeClass: TimeClass | null,
    signal: AbortSignal
  ) {
    const saved = await this.parts.progress.listGames({ accounts });
    const games = pickMainGames(saved.filter(isWithin(from)), timeClass);
    const analyses = await this.check(games, signal);
    signal.throwIfAborted();

    if (this.state.phase !== "done") this.setState({ phase: "finishing" });
    await this.parts.measureGames(analyses);
    signal.throwIfAborted();
    this.setState({ phase: "done", batch: undefined });
  }

  /**
   * The next statistics during a big check, or undefined if there are none
   * yet. They stay as they are until 100 more games are checked, also when it
   * starts again for a new game.
   */
  private async getNewBatch(
    checked: { game: GameRecord; analysis: GameAnalysis }[]
  ): Promise<Batch | undefined> {
    const size = getBatchSize(checked.length);
    if (size <= (this.state.batch?.size ?? 0)) return undefined;
    const newest = [...checked]
      .sort((a, b) => b.game.endedAt.localeCompare(a.game.endedAt))
      .slice(0, size);
    return { size, measures: await this.parts.measureGames(newest) };
  }

  /**
   * Gets the older games of the period, a page at a time. It remembers how far it got, so
   * closing the app or a site that stops answering only means that it carries
   * on next time.
   */
  private async loadOlder(
    accounts: ChessAccount[],
    from: string,
    signal: AbortSignal
  ) {
    const now = this.parts.now ?? Date.now;
    for (const account of accounts) {
      if ((this.olderRetryAt.get(account.site) ?? 0) > now()) continue;
      await this.loadOlderOf(account, from, signal);
    }
  }

  private async loadOlderOf(
    account: ChessAccount,
    from: string,
    signal: AbortSignal
  ) {
    const { progress, loadGames } = this.parts;
    const note = getOlderNote(account);
    let next = (await progress.getNote(note)) as GamesCursor | undefined;
    if (!next || next === ALL_LOADED) return;

    const saved = await progress.listGames({ account });
    const ids = new Set(saved.map(({ id }) => id));
    // Not the oldest saved one: an old game may have come from the account.
    let oldest = await progress.getNote(getOldestNote(account));
    const isPast = () => oldest !== undefined && oldest < from;
    if (isPast()) return;
    const linked = (await progress.listChessAccounts()).length;
    const mostGames = Math.floor(MOST_SAVED_GAMES / Math.max(1, linked));
    signal.throwIfAborted();
    this.setState({ phase: "collecting" });
    const others = this.state.collected - ids.size;

    while (next !== ALL_LOADED && !isPast()) {
      signal.throwIfAborted();
      const result = await loadGames({ ...account, ratings: {} }, next, {
        minGames: 1,
        signal,
      });
      signal.throwIfAborted();
      const { games } = result;
      await progress.saveOlderGames(games);
      signal.throwIfAborted();
      games.forEach(({ id }) => ids.add(id));
      this.setState({ collected: others + ids.size });

      const isEnough = ids.size >= mostGames;
      next = (isEnough ? null : result.next) ?? (ALL_LOADED as GamesCursor);
      oldest = findOldest(games, oldest);
      if (oldest) await progress.saveNote(getOldestNote(account), oldest);
      await progress.saveNote(note, next);
      if (result.status === "not-answering") {
        this.olderRetryAt.set(account.site, result.retryAt);
        return;
      }
    }
  }

  /**
   * A few games of other kinds, for the accuracy on Review games. Not part of the
   * job, so that nothing waits for it.
   */
  private checkOthers(
    accounts: ChessAccount[],
    from: string,
    timeClass: TimeClass | null
  ) {
    if (this.background) return;
    const background = new AbortController();
    this.background = background;
    const { signal } = background;
    const { progress } = this.parts;

    const work = async () => {
      const queue: GameRecord[] = [];
      const saved = await progress.listGames({ accounts });
      const others = pickOtherGames(saved.filter(isWithin(from)), timeClass);
      for (const game of others) {
        if (!(await progress.getAnalysis(game.id, "quick"))) queue.push(game);
      }
      signal.throwIfAborted();
      // One is left for a game that someone opens.
      const engines = Math.max(1, this.parts.countEngines() - 1);
      await this.analyse(queue, engines, signal, async (_, analysis) => {
        if (analysis) await progress.saveAnalysis(analysis);
      });
    };
    void work()
      .catch((error: unknown) => {
        if (!signal.aborted) console.error(error);
      })
      .finally(() => {
        if (this.background === background) this.background = undefined;
      });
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
      update: { newGames: 0, answered: false, site, retryAt },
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
    const loaded =
      !isUpdate && found.loaded?.games.length ? found.loaded : undefined;
    const result = loaded
      ? { status: "loaded" as const, ...loaded, listedAt: undefined }
      : await this.parts.loadGames(found.player, found.start, {
          ...(isUpdate && {
            since: new Date(
              Date.parse(saved[0].endedAt) - OVERLAP_MS
            ).toISOString(),
            lookFurther: {
              known: new Set(saved.map(({ endedAt }) => endedAt)),
              timeControls: refresh
                ? [...new Set(saved.map(({ timeControl }) => timeControl))]
                : [],
            },
          }),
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
    // The rest stay in this browser, because room in the account is scarce.
    const newest = loaded ? FOR_THE_ACCOUNT : result.games.length;
    await progress.saveGames(result.games.slice(0, newest));
    signal.throwIfAborted();
    const older = result.games.slice(newest);
    if (older.length) await progress.saveOlderGames(older);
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
      const oldest = isUpdate ? undefined : findOldest(result.games);
      if (oldest) await progress.saveNote(getOldestNote(account), oldest);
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

  private async check(all: GameRecord[], signal: AbortSignal) {
    const games = all.filter(({ id }) => !this.unreadable.has(id));
    const { progress } = this.parts;
    const analyses: { game: GameRecord; analysis: GameAnalysis }[] = [];
    const queue: GameRecord[] = [];
    for (const game of games) {
      const analysis = await progress.getAnalysis(game.id, "quick");
      if (analysis) analyses.push({ game, analysis });
      else queue.push(game);
    }
    let isAgain = false;
    for (const { id } of queue) {
      isAgain = await progress.hasOldAnalysis(id, "quick");
      if (isAgain) break;
    }
    // A few new games are added quietly, without steps.
    const isBig = queue.length >= GAMES_NEEDED;
    const firstBatch = isBig ? await this.getNewBatch(analyses) : undefined;
    signal.throwIfAborted();
    this.setState({
      ...(queue.length || this.state.phase !== "done"
        ? { phase: "checking" }
        : {}),
      toCheck: games.length,
      checked: analyses.length,
      queued: queue.length,
      isFirst: !isAgain && queue.length > 0 && queue.at(-1) === games.at(-1),
      isAgain,
      msLeft: undefined,
      ...(firstBatch && { batch: firstBatch }),
    });
    if (!queue.length) return analyses;

    // Only the newest go into the account, where room is scarce.
    const newest = new Set(games.slice(0, MAIN_GAMES).map(({ id }) => id));

    const waiting = queue.length;
    const engines = Math.min(this.parts.countEngines(), waiting);
    const durations: number[] = [];
    const failed: GameId[] = [];
    // Nobody waits for this: the engines go on with the next games.
    const showBatch = async () => {
      const batch = await this.getNewBatch(analyses);
      if (!batch || signal.aborted || this.state.phase === "done") return;
      if (batch.size > (this.state.batch?.size ?? 0)) this.setState({ batch });
    };
    await this.analyse(queue, engines, signal, async (game, analysis, ms) => {
      if (analysis) {
        analyses.push({ game, analysis });
        // The last step comes with "done".
        const isStep = getBatchSize(analyses.length) === analyses.length;
        if (isBig && isStep && analyses.length < games.length) {
          void showBatch().catch(console.error);
        }
        if (newest.has(game.id)) await progress.saveAnalysis(analysis);
        else await progress.saveOlderAnalyses([analysis]);
      } else failed.push(game.id);
      if (signal.aborted) return;
      durations.push(ms);
      const left = waiting - durations.length;
      this.setState({
        checked: this.state.checked + 1,
        msLeft:
          // The first ones to finish are the short ones.
          durations.length < Math.max(GAMES_TO_TIME, engines)
            ? undefined
            : (getUsual(durations) * left) / engines,
      });
    });
    signal.throwIfAborted();
    if (failed.length === waiting) throw new Error("No game could be checked");
    failed.forEach((id) => this.unreadable.add(id));
    return analyses;
  }

  /** Empties the queue. `onDone` gets no analysis if a game can't be read. */
  private async analyse(
    queue: GameRecord[],
    most: number,
    signal: AbortSignal,
    onDone: (
      game: GameRecord,
      analysis: GameAnalysis | undefined,
      ms: number
    ) => Promise<void>
  ) {
    const now = this.parts.now ?? Date.now;
    const aborted = createGate();
    signal.addEventListener("abort", aborted.open);

    const work = async () => {
      let engine: Awaited<ReturnType<GameChecksParts["createEngine"]>>;
      let isRunning = false;
      const start = async () => {
        engine = await this.parts.createEngine();
        isRunning = true;
      };
      const stop = () => {
        if (isRunning) engine.shutdown();
        isRunning = false;
      };
      signal.addEventListener("abort", stop);

      /** Reads a game, in several goes if the engines are needed elsewhere. */
      const read = async (game: GameRecord) => {
        const finished = new Map<string, PositionEval>();
        let ms = 0;
        for (;;) {
          while (this.guests.size && !signal.aborted) {
            stop();
            await Promise.race([this.freedom.opened, aborted.opened]);
          }
          if (signal.aborted) return;
          if (!isRunning) await start();
          if (signal.aborted) return;
          if (this.guests.size) continue;

          const startedAt = now();
          const result = await Promise.race([
            this.parts
              .analyseGame(engine as UciEngine, game, {
                preset: "quick",
                finished,
              })
              .then((analysis) => ({ analysis }))
              .catch((error: unknown) => {
                // One unreadable game shouldn't hold up the others.
                if (!signal.aborted && !this.guests.size) console.error(error);
                return { analysis: undefined };
              }),
            // A stopped engine never answers.
            this.interruption.opened,
            aborted.opened,
          ]);
          ms += now() - startedAt;
          if (signal.aborted) return;
          if (result && (result.analysis || !this.guests.size)) {
            return { analysis: result.analysis, ms };
          }
          stop();
        }
      };

      try {
        for (
          let game = queue.shift();
          game && !signal.aborted;
          game = queue.shift()
        ) {
          const result = await read(game);
          if (!result) return;
          await onDone(game, result.analysis, result.ms);
        }
      } finally {
        signal.removeEventListener("abort", stop);
        stop();
      }
    };

    const engines = Math.min(most, queue.length);
    const results = await Promise.allSettled(
      Array.from({ length: engines }, work)
    );
    signal.removeEventListener("abort", aborted.open);
    signal.throwIfAborted();
    const broken = results.find((result) => result.status === "rejected");
    if (broken && queue.length) throw broken.reason;
  }
}

/** When the oldest game ended that the pages so far had. */
const getOldestNote = (account: ChessAccount) =>
  `oldestLoaded:${toAccountKey(account)}`;

const findOldest = (games: GameRecord[], oldest?: string) =>
  games.reduce<string | undefined>(
    (first, { endedAt }) => (!first || endedAt < first ? endedAt : first),
    oldest
  );

/** A promise to open from outside. */
const createGate = () => {
  let open: () => void = () => {};
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { opened, open: () => open() };
};

/**
 * The average, where a game during which the phone was locked or the computer
 * asleep doesn't count as hours of work.
 */
const getUsual = (durations: number[]) => {
  const middle = [...durations].sort((a, b) => a - b)[durations.length >> 1];
  const sum = durations.reduce((all, ms) => all + Math.min(ms, middle * 3), 0);
  return sum / durations.length;
};

/** Not "olderGames", which said that only the last year was here. */
const getOlderNote = (account: ChessAccount) =>
  `allGames:${toAccountKey(account)}`;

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
