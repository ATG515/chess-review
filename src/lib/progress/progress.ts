import type {
  ChessAccount,
  GameAnalysis,
  GameId,
  GameRecord,
  GameStore,
} from "@/core";
import { ANALYSIS_VERSIONS, AnalysisPreset } from "@/lib/engine/presets";
import type { AccountService } from "./account";
import { LocalProgress } from "./local";
import { ENDGAME_ITEMS, endgameItemId, readEndgames } from "./endgames";
import {
  afterPractice,
  furthest,
  OPENING_ITEMS,
  openingItemId,
  readOpenings,
} from "./openings";
import { isSame } from "./pack";
import { sync } from "./sync";
import {
  Account,
  Json,
  LabelCorrection,
  LinkedAccount,
  PracticeResult,
  ProgressState,
  StoredAnalysis,
  StoredGame,
  StoredItem,
} from "./types";

/** Waits for a burst of changes to finish, such as a month of games. */
const SAVE_DELAY_MS = 2_000;
const RETRY_DELAY_MS = 30_000;

/** As JSON. The database refuses items of more than 8,192 bytes, and one that
 * it refused would hold up everything saved after it. */
const MAX_ITEM_LENGTH = 2_700;

export interface ProgressOptions {
  openLocal?: () => Promise<LocalProgress>;
  /** Missing when the app was built without a Supabase project. */
  connect?: () => Promise<AccountService>;
  /** Whether signing in works at the moment. */
  canSignIn?: () => Promise<boolean>;
  /** Whether there is a sign-in to pick up when the app starts. */
  hasSignIn?: () => boolean;
  /** Whether Google just sent the player back with a sign-in to finish. */
  isReturning?: () => boolean;
  /** Whether the player just came back from Google without signing in. */
  takeSignInError?: () => boolean;
}

/** Everything the player keeps: games, analysis, practice and settings. */
export class Progress implements GameStore {
  private state: ProgressState;
  private readonly stateListeners = new Set<() => void>();
  private readonly gameListeners = new Set<(ids: GameId[]) => void>();

  private readonly openingListeners = new Set<() => void>();
  private readonly endgameListeners = new Set<() => void>();

  private local?: Promise<LocalProgress>;
  private accounts?: Promise<AccountService>;
  private started?: Promise<void>;

  private timer?: ReturnType<typeof setTimeout>;
  private running?: { controller: AbortController; done: Promise<void> };
  /** True while signing out or deleting, when nothing may sync. */
  private closing = false;

  constructor(private readonly options: ProgressOptions = {}) {
    this.state = {
      ready: false,
      accountsAvailable: false,
      status: "browser-only",
      signInFailed: false,
    };
  }

  // Starting and watching -----------------------------------------------------

  /**
   * Picks up a saved sign-in, or finishes one when Google has just sent the
   * player back. Call it once when the app opens. Games can be read and saved
   * before it finishes.
   */
  start() {
    this.started ??= this.open();
    return this.started;
  }

  private async open() {
    let signInFailed = this.options.takeSignInError?.() ?? false;
    const isReturning = this.options.isReturning?.() ?? false;
    this.syncWhenBack();
    void this.checkCanSignIn();
    try {
      if (this.options.connect && this.options.hasSignIn?.()) {
        const accounts = await this.connect();
        const account = await accounts.current();
        if (isReturning && !account) signInFailed = true;
        if (account && !(await accounts.exists())) {
          // Deleted on another device.
          await this.close();
        } else {
          await this.accountChanged(account);
        }
      } else if (await (await this.openLocal()).owner()) {
        this.setState({ status: "signed-out" });
      }
    } catch {
      // Couldn't download the Supabase library, such as when offline.
      this.setState({ status: "waiting" });
      setTimeout(() => void this.open(), RETRY_DELAY_MS);
    } finally {
      this.setState({ ready: true, signInFailed });
    }
  }

  private async checkCanSignIn() {
    if (this.state.accountsAvailable) return;
    try {
      if (await this.options.canSignIn?.()) {
        this.setState({ accountsAvailable: true });
      }
    } catch {
      // Offline. It asks again when the connection is back.
    }
  }

  /** The current state. A new object whenever something changed. */
  getState = () => this.state;

  /** Calls back when `getState()` changes. Returns a function to stop. */
  watchState = (listener: () => void) => {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  };

  private setState(change: Partial<ProgressState>) {
    this.state = { ...this.state, ...change };
    this.stateListeners.forEach((listener) => listener());
  }

  private openLocal() {
    this.local ??= (this.options.openLocal ?? LocalProgress.open)();
    return this.local;
  }

  // Accounts ------------------------------------------------------------------

  /**
   * Goes to Google, which returns to `returnTo`, an address inside the app.
   * Everything saved in this browser then moves into the account.
   */
  async signInWithGoogle(returnTo: string) {
    this.setState({ signInFailed: false });
    await (await this.connect()).signInWithGoogle(returnTo);
  }

  /**
   * Saves what is left, then signs out and clears this browser. If some changes
   * can't be saved it does nothing and returns how many, so the screen can ask
   * first. Call it with `loseUnsaved` to sign out anyway. Without an account,
   * everything counts as unsaved.
   */
  async signOut({ loseUnsaved = false } = {}): Promise<{ unsaved: number }> {
    const local = await this.openLocal();
    if (!loseUnsaved) {
      if (this.state.account) await this.syncNow();
      const unsaved = await local.unsavedCount();
      if (unsaved > 0) return { unsaved };
    }
    await this.close();
    return { unsaved: 0 };
  }

  /**
   * Deletes everything here and in the account, and the account itself. Throws
   * if the account can't be reached, with nothing deleted.
   */
  async deleteMyData() {
    if (this.state.status === "signed-out") {
      throw new Error("Sign in again before deleting the account's data");
    }
    await this.close((accounts) => accounts.deleteAccount());
  }

  private connect() {
    if (!this.options.connect) throw new Error("Accounts aren't set up");
    this.accounts ??= this.options.connect().then(
      (accounts) => {
        accounts.onChange((account) => {
          if (!this.closing && account?.id !== this.state.account?.id) {
            void this.accountChanged(account);
          }
        });
        return accounts;
      },
      (error) => {
        // Such as being offline. Let the next attempt download it again.
        this.accounts = undefined;
        throw error;
      }
    );
    return this.accounts;
  }

  private async accountChanged(account: Account | undefined) {
    if (account?.id === this.state.account?.id && account) return;
    await this.stopSync();
    const local = await this.openLocal();

    if (!account) {
      // Another tab signing out clears the browser. If progress is still here,
      // the sign-in ran out, and it waits for the same player to return.
      const status = (await local.owner()) ? "signed-out" : "browser-only";
      this.setState({ account: undefined, status });
      this.tellGames([]);
      return;
    }

    await local.claim(account.id);
    this.setState({
      account,
      accountsAvailable: true,
      status: "syncing",
      signInFailed: false,
    });
    this.tellGames([]);
    this.syncSoon(0);
  }

  /**
   * Clears this browser and signs out, after doing `first`. If that fails,
   * nothing else happens.
   */
  private async close(first?: (accounts: AccountService) => Promise<void>) {
    this.closing = true;
    try {
      await this.stopSync();
      const accounts = this.accounts && (await this.accounts);
      const local = await this.openLocal();
      if (accounts && this.state.account) await first?.(accounts);

      await oneTabAtATime(async () => {
        // Clearing comes first, so that other tabs find nothing to keep when
        // they hear about the sign-out.
        await local.clear();
        await accounts?.signOut();
      });
      this.setState({ account: undefined, status: "browser-only" });
      this.tellGames([]);
    } finally {
      this.closing = false;
      this.syncSoon(0);
    }
  }

  // Syncing -------------------------------------------------------------------

  /** Syncs now if signed in. Never throws: `getState().status` has the result. */
  async syncNow() {
    clearTimeout(this.timer);
    if (this.running) await this.running.done;
    // Another caller may have been waiting for the same sync.
    if (this.running) return this.running.done;
    if (!this.state.account) return;

    const controller = new AbortController();
    const done = this.runSync(controller.signal).finally(() => {
      this.running = undefined;
    });
    this.running = { controller, done };
    return done;
  }

  private async runSync(signal: AbortSignal) {
    this.setState({ status: "syncing" });
    try {
      const accounts = await this.connect();
      const local = await this.openLocal();
      await oneTabAtATime(async () => {
        // Another tab may have signed out while this one waited its turn.
        if ((await local.owner()) !== this.state.account?.id) return;
        await sync({
          local,
          remote: accounts.progress,
          signal,
          onGames: (ids) => this.tellGames(ids),
          onItems: (items) => {
            if (items.some(({ id }) => id.startsWith(OPENING_ITEMS))) {
              this.tellOpenings();
            }
            if (items.some(({ id }) => id.startsWith(ENDGAME_ITEMS))) {
              this.tellEndgames();
            }
          },
        });
      }, signal);
      this.setState({ status: "saved" });
      if ((await local.unsavedCount()) > 0) this.syncSoon();
    } catch {
      if (signal.aborted) return;
      this.setState({ status: "waiting" });
      this.syncSoon(RETRY_DELAY_MS);
      void this.checkAccountExists();
    }
  }

  private async checkAccountExists() {
    try {
      const accounts = await this.connect();
      if (!(await accounts.exists()) && !this.closing) {
        await this.close();
      }
    } catch {
      // Offline. The next sync tries again.
    }
  }

  /** Coming back to the app is when another device's changes matter. */
  private syncWhenBack() {
    if (typeof window === "undefined" || this.state.ready) return;
    window.addEventListener("online", () => {
      void this.checkCanSignIn();
      this.syncSoon(0);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") this.syncSoon(0);
    });
  }

  private syncSoon(delay = SAVE_DELAY_MS) {
    if (!this.state.account || this.closing) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.syncNow(), delay);
  }

  private async stopSync() {
    clearTimeout(this.timer);
    this.running?.controller.abort();
    await this.running?.done;
    clearTimeout(this.timer);
  }

  // Games ---------------------------------------------------------------------

  async listGames(filter: Parameters<GameStore["listGames"]>[0] = {}) {
    const { account, accounts, from, to } = filter;
    const games = (await (await this.openLocal()).games()).flatMap(
      ({ game }) => (game ? [game] : [])
    );
    return games
      .filter(
        (game) =>
          (!account || isAccount(game.account, account)) &&
          (!accounts ||
            accounts.some((item) => isAccount(game.account, item))) &&
          (!from || Date.parse(game.endedAt) >= Date.parse(from)) &&
          (!to || Date.parse(game.endedAt) < Date.parse(to))
      )
      .sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt));
  }

  async getGame(id: GameId) {
    return (await (await this.openLocal()).get("games", id))?.game;
  }

  /** Games already here are updated and keep their analysis. */
  async saveGames(games: GameRecord[]) {
    const local = await this.openLocal();
    const changedAt = Date.now();
    const written = await local.edit(
      "games",
      games.map((game) => ({ id: game.id, game, deleted: false, changedAt })),
      (current, next) =>
        // Not as text: a game from the account has its fields in another order.
        isSame(current?.game, next.game) ? undefined : next
    );
    this.changed(written.map((game) => game.id));
  }

  /**
   * For older games, which the chess site can always give again. They stay in
   * this browser, because room in the accounts is what runs out first. One that
   * gets analysed moves into the account. Games already here stay as they are.
   */
  async saveOlderGames(games: GameRecord[]) {
    const local = await this.openLocal();
    const changedAt = Date.now();
    const written = await local.merge(
      "games",
      games.map((game) => ({ id: game.id, game, deleted: false, changedAt })),
      (current, next) => {
        if (!current) return next;
        if (!current.deleted) return undefined;
        // The account must hear that a game it saw deleted is back.
        return isOnlyHere(current) ? next : asUnsaved(next);
      }
    );
    this.tellGames(written.map((game) => game.id));
    if (written.some((game) => game.dirty)) this.syncSoon();
  }

  /** Also deletes their analysis. Saving a game again brings it back. */
  async deleteGames(ids: GameId[]) {
    const local = await this.openLocal();
    const changedAt = Date.now();
    await local.merge(
      "games",
      ids.map((id) => ({ id, deleted: true, changedAt })),
      (current, next) => {
        if (!current || current.deleted) return undefined;
        return isOnlyHere(current) ? next : asUnsaved(next);
      }
    );
    this.changed(ids);
  }

  async getAnalysis(id: GameId, preset: AnalysisPreset) {
    const stored = await (await this.openLocal()).get("analyses", [id, preset]);
    return stored?.analysis.version === ANALYSIS_VERSIONS[preset]
      ? stored.analysis
      : undefined;
  }

  /** Whether it was analysed before the engine's work changed. */
  async hasOldAnalysis(id: GameId, preset: AnalysisPreset) {
    const stored = await (await this.openLocal()).get("analyses", [id, preset]);
    return (
      stored !== undefined &&
      stored.analysis.version < ANALYSIS_VERSIONS[preset]
    );
  }

  async saveAnalysis(analysis: GameAnalysis) {
    const local = await this.openLocal();
    const { gameId, preset } = analysis;
    // The account only takes the analysis of a game it has.
    await local.merge(
      "games",
      [{ id: gameId, deleted: false, changedAt: Date.now() }],
      (current) =>
        current && !current.deleted && isOnlyHere(current)
          ? asUnsaved(current)
          : undefined
    );
    await local.edit("analyses", [{ gameId, preset, analysis }], newerAnalysis);
    this.changed([gameId]);
  }

  /**
   * For checks nobody asked for one by one. Those of older games stay in this
   * browser with their games. See `saveOlderGames`.
   */
  async saveOlderAnalyses(analyses: GameAnalysis[]) {
    const local = await this.openLocal();
    const inAccount = new Set<GameId>();
    for (const { gameId } of analyses) {
      const game = await local.get("games", gameId);
      if (game && !isOnlyHere(game)) inAccount.add(gameId);
    }
    await local.merge(
      "analyses",
      analyses.map((analysis) => ({
        gameId: analysis.gameId,
        preset: analysis.preset,
        analysis,
        ...(inAccount.has(analysis.gameId) && { dirty: crypto.randomUUID() }),
      })),
      newerAnalysis
    );
    this.tellGames(analyses.map(({ gameId }) => gameId));
    if (inAccount.size) this.syncSoon();
  }

  /**
   * Calls back with the games that changed, whether saved here or fetched from
   * the account. An empty list means anything may have changed, such as after
   * signing in or out.
   */
  subscribe(onChange: (ids: GameId[]) => void) {
    this.gameListeners.add(onChange);
    return () => {
      this.gameListeners.delete(onChange);
    };
  }

  private changed(ids: GameId[]) {
    if (ids.length === 0) return;
    this.tellGames(ids);
    this.syncSoon();
  }

  private tellGames(ids: GameId[]) {
    this.gameListeners.forEach((listener) => listener(ids));
    // Everything may have changed, such as after signing in or out.
    if (ids.length > 0) return;
    this.tellOpenings();
    this.tellEndgames();
  }

  // Linked chess accounts, practice and settings ------------------------------

  async listChessAccounts() {
    return this.readItems<LinkedAccount>("account");
  }

  /** Adds it, or updates what is known about it. */
  async saveChessAccount({ site, username, profile }: LinkedAccount) {
    await this.writeItem("account", accountId({ site, username }), {
      site,
      username,
      ...(profile !== undefined && { profile }),
    });
  }

  /** Also deletes the games that came from it. */
  async removeChessAccount(account: ChessAccount) {
    await this.writeItem("account", accountId(account), undefined);
    const games = await this.listGames({ account });
    await this.deleteGames(games.map((game) => game.id));
  }

  async listPractice() {
    return this.readItems<PracticeResult>("practice");
  }

  /** Replaces the earlier result for the same move. */
  async savePractice(result: PracticeResult) {
    await this.writeItem("practice", `${result.gameId} ${result.ply}`, {
      ...result,
    });
  }

  /** Adds an attempt to what is known about the move. */
  async recordPractice({
    gameId,
    ply,
    wrongTries,
    outcome,
  }: Pick<PracticeResult, "gameId" | "ply"> & {
    /** Left out, the number from before stays. */
    wrongTries?: number;
    outcome: "found" | "shown" | "wrong";
  }) {
    const now = new Date().toISOString();
    const earlier = (await this.listPractice()).find(
      (result) => result.gameId === gameId && result.ply === ply
    );
    const solvedAt =
      earlier?.solvedAt ?? (outcome === "found" ? now : undefined);
    const shownAt = earlier?.shownAt ?? (outcome === "shown" ? now : undefined);
    await this.savePractice({
      gameId,
      ply,
      wrongTries: wrongTries ?? earlier?.wrongTries ?? 0,
      lastTriedAt: now,
      ...(solvedAt ? { solvedAt } : {}),
      ...(shownAt ? { shownAt } : {}),
    });
  }

  /** The move labels the player disagreed with, in one game or in all. */
  async listLabelCorrections(gameId?: GameId) {
    const items = await (await this.openLocal()).items("setting");
    return items
      .filter(({ id, deleted }) => !deleted && id.startsWith(CORRECTION))
      .map(({ data }) => data as unknown as LabelCorrection)
      .filter((correction) => !gameId || correction.gameId === gameId);
  }

  /** Replaces the earlier correction of the same move. */
  async saveLabelCorrection(correction: LabelCorrection) {
    await this.writeItem("setting", correctionId(correction), {
      ...correction,
    });
  }

  async removeLabelCorrection(move: Pick<LabelCorrection, "gameId" | "ply">) {
    await this.writeItem("setting", correctionId(move), undefined);
  }

  // Learn Openings ------------------------------------------------------------

  /** The openings the player has started, the latest first. */
  async listOpenings() {
    const local = await this.openLocal();
    return readOpenings(await local.items("setting", OPENING_ITEMS));
  }

  /**
   * Calls back when `listOpenings()` may have changed: here, on another device,
   * or by signing in or out. Returns a function to stop.
   */
  subscribeOpenings(onChange: () => void) {
    this.openingListeners.add(onChange);
    return () => {
      this.openingListeners.delete(onChange);
    };
  }

  private tellOpenings() {
    this.openingListeners.forEach((listener) => listener());
  }

  /** The player opened the lesson. Later calls keep the first date. */
  async startOpening(opening: string) {
    await this.saveOnce(openingItemId(opening, "started"));
  }

  /** The player finished or skipped the reading. */
  async finishReading(opening: string) {
    await this.saveOnce(openingItemId(opening, "read"));
  }

  /**
   * The player played a branch to its end on the learning board, so it is seen.
   * `moves` starts after the opening's own moves, such as "Bc5 c3 Nf6 d3".
   */
  async saveSeenBranch(opening: string, moves: string) {
    await this.saveOnce(openingItemId(opening, "learnt", moves));
  }

  /** How far the player is in a branch: its moves so far. */
  async saveReachedBranch(opening: string, moves: string) {
    const at = new Date().toISOString();
    const [firstMove] = moves.split(" ");
    await this.changeItem(
      "setting",
      openingItemId(opening, "halfway", firstMove),
      (current) => furthest(current, moves, at)
    );
    this.tellOpenings();
  }

  /**
   * The player went through a branch from memory. `clean` is false after a slip,
   * a hint or a move that was shown. A clean run makes a seen branch learnt, for good.
   * `dueAt` says when to play it again.
   */
  async savePractisedBranch(opening: string, moves: string, clean: boolean) {
    const at = new Date().toISOString();
    await this.changeItem(
      "setting",
      openingItemId(opening, "practised", moves),
      (current) => afterPractice(current, clean, at)
    );
    if (clean) await this.saveOnce(openingItemId(opening, "passed", moves));
    else this.tellOpenings();
  }

  private async saveOnce(id: string) {
    await this.keepFirst(id);
    this.tellOpenings();
  }

  /** When something was first done. */
  private async keepFirst(id: string) {
    const at = new Date().toISOString();
    await this.changeItem("setting", id, (current) => current ?? { at });
  }

  // Practice Endgames ---------------------------------------------------------

  /** The endgames the player has started, the latest first. */
  async listEndgames() {
    const local = await this.openLocal();
    return readEndgames(await local.items("setting", ENDGAME_ITEMS));
  }

  /** Like `subscribeOpenings`, for `listEndgames()`. */
  subscribeEndgames(onChange: () => void) {
    this.endgameListeners.add(onChange);
    return () => {
      this.endgameListeners.delete(onChange);
    };
  }

  private tellEndgames() {
    this.endgameListeners.forEach((listener) => listener());
  }

  /** The player opened it to learn it or to be tested. */
  async startEndgame(endgame: string) {
    await this.keepFirst(endgameItemId(endgame, "started"));
    this.tellEndgames();
  }

  /** The player reached the goal in Learn. */
  async saveLearntEndgame(endgame: string) {
    await this.keepFirst(endgameItemId(endgame, "learnt"));
    this.tellEndgames();
  }

  /** The player finished a test. Once passed, it stays passed. */
  async saveTestedEndgame(endgame: string, passed: boolean) {
    await this.writeItem("setting", endgameItemId(endgame, "tested"), {
      at: new Date().toISOString(),
    });
    if (passed) await this.keepFirst(endgameItemId(endgame, "passed"));
    this.tellEndgames();
  }

  /** A small value kept under a name of your choice. Follows the player. */
  async getSetting<T extends Json>(name: string) {
    const item = await (await this.openLocal()).get("items", ["setting", name]);
    return item?.data as T | undefined;
  }

  /** `undefined` removes it. For small values only: see MAX_ITEM_LENGTH. */
  async saveSetting(name: string, value: Json | undefined) {
    await this.writeItem("setting", name, value ?? undefined);
  }

  /** Like a setting, but it doesn't leave this browser. Signing out clears it. */
  async getNote(name: string) {
    return (await this.openLocal()).note(name);
  }

  async saveNote(name: string, value: string) {
    await (await this.openLocal()).setNote(name, value);
  }

  private async readItems<T>(kind: StoredItem["kind"]) {
    const items = await (await this.openLocal()).items(kind);
    return items.filter((item) => !item.deleted).map((item) => item.data as T);
  }

  private async writeItem(
    kind: StoredItem["kind"],
    id: string,
    value: unknown
  ) {
    await this.changeItem(kind, id, () => value as Json | undefined);
  }

  /** In one step, so that a change made in another tab isn't lost. */
  private async changeItem(
    kind: StoredItem["kind"],
    id: string,
    change: (current: Json | undefined) => Json | undefined
  ) {
    const tooBig = (data: Json | undefined) =>
      data !== undefined && JSON.stringify(data).length > MAX_ITEM_LENGTH;
    let refused = false;
    const local = await this.openLocal();
    await local.edit(
      "items",
      [{ kind, id, deleted: false, changedAt: Date.now() }],
      (current, next) => {
        const data = change(current?.data);
        refused = tooBig(data);
        // The same object means there is nothing to change.
        if (refused || (data !== undefined && data === current?.data)) {
          return undefined;
        }
        return {
          ...next,
          data,
          deleted: data === undefined,
          // Two changes in the same millisecond still have an order.
          changedAt: Math.max(next.changedAt, (current?.changedAt ?? 0) + 1),
        };
      }
    );
    if (refused) throw new Error(`Too big to save: ${kind} ${id}`);
    this.syncSoon();
  }
}

/** Kept as settings, because the database takes no new kinds of item. */
const CORRECTION = "label ";

const correctionId = ({
  gameId,
  ply,
}: Pick<LabelCorrection, "gameId" | "ply">) => `${CORRECTION}${gameId} ${ply}`;

/** The account doesn't have this game, and isn't waiting for it either. */
const isOnlyHere = ({ dirty, syncedAt }: StoredGame) => !dirty && !syncedAt;

const asUnsaved = (game: StoredGame): StoredGame => ({
  ...game,
  dirty: crypto.randomUUID(),
});

const newerAnalysis = (
  current: StoredAnalysis | undefined,
  next: StoredAnalysis
) =>
  current && current.analysis.version >= next.analysis.version
    ? undefined
    : next;

const accountId = ({ site, username }: ChessAccount) =>
  `${site}:${username.toLowerCase()}`;

const isAccount = (a: ChessAccount | undefined, b: ChessAccount) =>
  a !== undefined && accountId(a) === accountId(b);

/** Two tabs share one browser store, so only one of them syncs at a time. */
const oneTabAtATime = <T>(work: () => Promise<T>, signal?: AbortSignal) =>
  navigator.locks
    ? navigator.locks.request("chess-review-sync", { signal }, work)
    : work();
