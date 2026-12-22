import { Chess, Square } from "chess.js";
import type { GameId, GameRecord, GameStore, Opening, Side } from "@/core";
import type { ComputerPlayer } from "./computerPlayer";
import {
  createGame,
  describeMove,
  fromUci,
  getOutcome,
  getSideToMove,
  getUndoCount,
  PlayerDetails,
  replayGame,
  toGameRecord,
} from "./game";
import { getLevel } from "./levels";
import type { PlayStorage } from "./storage";
import type {
  ComputerGame,
  LevelId,
  Outcome,
  PlayedMove,
  PlaySettings,
  PromotionPiece,
} from "./types";

export type PlayPhase =
  /** Choosing a level and a side. */
  "setup" | "playerTurn" | "computerTurn" | "over";

export interface PlayState {
  phase: PlayPhase;
  /** The game that "Resume" opens. Only set during "setup". */
  unfinished?: { level: LevelId; moveNumber: number };
  gameId?: GameId;
  settings?: PlaySettings;
  userSide: Side;
  fen?: string;
  /** Every move so far. A new move is always added on its own. */
  moves: PlayedMove[];
  /** Where each of the player's pieces can go. Empty unless it's their turn. */
  legalMoves: ReadonlyMap<Square, Square[]>;
  /** The square of a king in check. */
  checkSquare?: Square;
  canUndo: boolean;
  outcome?: Outcome;
  /** The engine stopped answering. "retry" asks it again. */
  computerFailed: boolean;
  /**
   * Whether the finished game is in My games, and so can be reviewed.
   * "skipped" means the player never moved, so there is nothing to review.
   */
  saved: "no" | "saving" | "yes" | "failed" | "skipped";
}

export type MoveResult = "played" | "needsPromotion" | "illegal";

export interface PlaySessionOptions {
  computer: Pick<ComputerPlayer, "chooseMove" | "prepare" | "close">;
  storage: PlayStorage;
  gameStore: Pick<GameStore, "saveGames">;
  getPlayer?: () => PlayerDetails;
  findOpening?: (moves: string[]) => Opening | undefined;
  random?: () => number;
  /**
   * The shortest time between the player's move and the reply. Keep it longer
   * than the board's move animation, so that one move ends before the next.
   */
  minReplyMs?: number;
}

type ReplayedGame = { game: ComputerGame } & ReturnType<typeof replayGame>;

const NO_MOVES: ReadonlyMap<Square, Square[]> = new Map();

const SETUP: PlayState = {
  phase: "setup",
  userSide: "white",
  moves: [],
  legalMoves: NO_MOVES,
  canUndo: false,
  computerFailed: false,
  saved: "no",
};

/**
 * One player's games against the computer, from set-up to the result. It knows
 * nothing about React or the screen. A screen reads "getState", which returns
 * a new object after every change, and is told of changes by "subscribe".
 */
export class PlaySession {
  private state: PlayState = SETUP;
  private game?: ComputerGame;
  private chess = new Chess();
  private moves: PlayedMove[] = [];
  private computerFailed = false;
  private saved: PlayState["saved"] = "no";
  private thinking?: AbortController;
  /** The unfinished game, already replayed, so that resuming it is instant. */
  private waiting?: ReplayedGame;
  private readonly listeners = new Set<() => void>();
  private readonly options: PlaySessionOptions;

  constructor(options: PlaySessionOptions) {
    this.options = options;
  }

  public readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  public readonly getState = (): PlayState => this.state;

  /** Looks for stored games. Call it when the screen opens. */
  public open(): void {
    if (!this.game) this.showSetup();

    const { storage } = this.options;
    if (storage.loadUnsaved().length) {
      this.saveFinished().catch(console.error);
    }
  }

  /** Starts a new game. An unfinished one is dropped. */
  public start(settings: PlaySettings): void {
    const game = createGame(settings, { random: this.options.random });
    this.options.storage.saveCurrent(game);
    this.begin({ game, ...replayGame(game) });
  }

  public resume(): boolean {
    if (this.state.phase !== "setup" || !this.waiting) return false;
    this.begin(this.waiting);
    return true;
  }

  /** The same level, side choice and starting position again. */
  public playAgain(): void {
    if (this.game) this.start(this.game.settings);
  }

  /** Back to set-up. A game that isn't over waits there to be resumed. */
  public leave(): void {
    this.stopThinking();
    this.game = undefined;
    this.showSetup();
  }

  /** Stops the engine. The session can still be opened again. */
  public close(): void {
    this.leave();
    this.options.computer.close();
  }

  public move(
    from: Square,
    to: Square,
    promotion?: PromotionPiece
  ): MoveResult {
    if (this.state.phase !== "playerTurn") return "illegal";
    if (!this.state.legalMoves.get(from)?.includes(to)) return "illegal";

    const isPromotion = this.chess.get(from)?.type === "p" && /[18]$/.test(to);
    if (isPromotion && !promotion) return "needsPromotion";

    this.play(`${from}${to}${isPromotion ? promotion : ""}`);
    return "played";
  }

  /** Takes back the player's last move and the computer's reply to it. */
  public undo(): boolean {
    if (!this.game || !this.state.canUndo) return false;

    const count = getUndoCount(this.moves);
    for (let i = 0; i < count; i++) this.chess.undo();
    this.moves = this.moves.slice(0, -count);
    this.updateGame({ moves: this.game.moves.slice(0, -count) });
    this.refresh();
    return true;
  }

  public resign(): boolean {
    const { phase } = this.state;
    if (phase !== "playerTurn" && phase !== "computerTurn") return false;

    this.stopThinking();
    this.computerFailed = false;
    this.updateGame({ resigned: true });
    this.continueGame();
    return true;
  }

  /** Tries again after "computerFailed", or after saving failed. */
  public retry(): void {
    if (this.computerFailed) void this.playComputerMove();
    else if (this.saved === "failed") void this.finishGame();
  }

  private showSetup(): void {
    const { storage } = this.options;
    const stored = storage.loadCurrent();
    this.waiting = stored && tryReplay(stored);
    if (stored && !this.waiting) storage.saveCurrent(undefined);

    this.setState({
      ...SETUP,
      unfinished: this.waiting && {
        level: this.waiting.game.settings.level,
        moveNumber: this.waiting.chess.moveNumber(),
      },
    });
  }

  private begin({ game, chess, moves }: ReplayedGame): void {
    this.stopThinking();
    this.waiting = undefined;
    this.game = game;
    this.chess = chess;
    this.moves = moves;
    this.computerFailed = false;
    this.saved = "no";
    // If the engine can't start, that shows when the computer has to move.
    this.options.computer.prepare().catch(() => undefined);
    this.continueGame();
  }

  private play(uci: string): void {
    if (!this.game) return;
    const move = this.chess.move(fromUci(uci));
    this.moves = [...this.moves, describeMove(move, this.game.userSide)];
    this.updateGame({ moves: [...this.game.moves, move.lan] });
    this.continueGame();
  }

  private continueGame(): void {
    this.refresh();
    if (this.state.phase === "computerTurn") void this.playComputerMove();
    if (this.state.phase === "over") void this.finishGame();
  }

  private async playComputerMove(): Promise<void> {
    if (!this.game) return;
    const thinking = new AbortController();
    this.thinking = thinking;
    if (this.computerFailed) {
      this.computerFailed = false;
      this.refresh();
    }

    const { level, startFen } = this.game.settings;
    try {
      const [uci] = await Promise.all([
        this.options.computer.chooseMove(
          { level, startFen, moves: this.game.moves },
          thinking.signal
        ),
        wait(this.options.minReplyMs ?? 600),
      ]);
      if (thinking.signal.aborted) return;
      this.play(uci);
    } catch (error) {
      if (thinking.signal.aborted) return;
      console.error(error);
      this.computerFailed = true;
      this.refresh();
    }
  }

  private stopThinking(): void {
    this.thinking?.abort();
    this.thinking = undefined;
  }

  /** Moves the game from "being played" to My games. */
  private async finishGame(): Promise<void> {
    const { game } = this;
    const outcome = game && getOutcome(this.chess, game);
    if (!game || !outcome) return;

    const show = (saved: PlayState["saved"]) => {
      // Another game may have started in the meantime.
      if (this.game?.id !== game.id) return;
      this.saved = saved;
      this.refresh();
    };

    const { storage, getPlayer, findOpening } = this.options;
    if (!this.moves.some((move) => move.by === "player")) {
      storage.saveCurrent(undefined);
      show("skipped");
      return;
    }

    show("saving");
    try {
      const record = toGameRecord(
        game,
        outcome,
        { moves: this.moves, finalFen: this.chess.fen() },
        { player: getPlayer?.(), findOpening }
      );
      storage.saveUnsaved([
        ...storage.loadUnsaved().filter(({ id }) => id !== record.id),
        record,
      ]);
      storage.saveCurrent(undefined);
      await this.saveFinished(record);
      show("yes");
    } catch (error) {
      console.error(error);
      show("failed");
    }
  }

  /** Games stay in "unsaved" until My games has really taken them. */
  private async saveFinished(latest?: GameRecord): Promise<void> {
    const { storage, gameStore } = this.options;
    const waiting = storage.loadUnsaved();
    // Browser storage can be blocked, so the latest game is always included.
    const games =
      latest && !waiting.some(({ id }) => id === latest.id)
        ? [...waiting, latest]
        : waiting;

    await gameStore.saveGames(games);

    const done = new Set(games.map(({ id }) => id));
    storage.saveUnsaved(
      storage.loadUnsaved().filter(({ id }) => !done.has(id))
    );
  }

  private updateGame(change: Partial<ComputerGame>): void {
    if (!this.game) return;
    this.game = { ...this.game, ...change };
    if (getOutcome(this.chess, this.game)) {
      this.game.finishedAt = new Date().toISOString();
    }
    this.options.storage.saveCurrent(this.game);
  }

  private refresh(): void {
    if (!this.game) return;
    const { settings, userSide, id } = this.game;
    const outcome = getOutcome(this.chess, this.game);
    const phase = outcome
      ? "over"
      : getSideToMove(this.chess) === userSide
        ? "playerTurn"
        : "computerTurn";

    this.setState({
      phase,
      gameId: id,
      settings,
      userSide,
      fen: this.chess.fen(),
      moves: this.moves,
      legalMoves: phase === "playerTurn" ? getLegalMoves(this.chess) : NO_MOVES,
      checkSquare: this.chess.isCheck()
        ? this.chess.findPiece({ type: "k", color: this.chess.turn() })[0]
        : undefined,
      canUndo: phase === "playerTurn" && getUndoCount(this.moves) > 0,
      outcome,
      computerFailed: this.computerFailed,
      saved: this.saved,
    });
  }

  private setState(state: PlayState): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Undefined when stored data is damaged, so it can never break the screen. */
const tryReplay = (game: ComputerGame): ReplayedGame | undefined => {
  try {
    getLevel(game.settings.level);
    return { game, ...replayGame(game) };
  } catch {
    return undefined;
  }
};

/**
 * Reads the squares from the moves' names. Asking chess.js for detailed moves
 * is simpler, but takes over 4 ms on a laptop, too long during an animation.
 */
const getLegalMoves = (chess: Chess): Map<Square, Square[]> => {
  const targets = new Map<Square, Square[]>();
  for (const piece of chess.board().flat()) {
    if (piece?.color !== chess.turn()) continue;

    const squares = chess
      .moves({ square: piece.square })
      .map((san) => getTarget(san, piece.square));
    // A promotion is listed once for each piece it can become.
    if (squares.length) targets.set(piece.square, [...new Set(squares)]);
  }
  return targets;
};

const getTarget = (san: string, from: Square): Square => {
  const row = from[1];
  if (san.startsWith("O-O-O")) return `c${row}` as Square;
  if (san.startsWith("O-O")) return `g${row}` as Square;
  return san.match(/[a-h][1-8](?=(=[QRBN])?[+#]?$)/)![0] as Square;
};
