import { Chess, type Move } from "chess.js";
import type { AnalysedPosition } from "@/core";
import { boardKey } from "./board";
import {
  endByRules,
  type EndgameEnd,
  type EndgameEnding,
  reachedOnBoard,
} from "./goal";
import {
  chanceOf,
  findMoveNote,
  findNote,
  givesGoalAway,
  keepsGoal,
} from "./judge";
import type { EndgameMistake, EndgamePosition, GoodMove } from "./types";

/** What became of one of the player's moves. */
export type Verdict =
  | { kind: "good"; note?: GoodMove }
  /** Still winning, but this board was here before. */
  | { kind: "detour" }
  | {
      kind: "mistake";
      note?: EndgameMistake;
      /** The move ended the game, and not the way it should. */
      end?: EndgameEnding;
    };

export type EndgamePhase =
  | "player"
  /** Learn only: the computer waits until the move has been judged. */
  | "judging"
  /** Learn only: after a mistake, until it is taken back. */
  | "stopped"
  | "computer"
  | "over";

export interface EndgameState {
  phase: EndgamePhase;
  /** Every move so far. The player's are the first, the third and so on. */
  moves: Move[];
  fen: string;
  /** By the number of the move in `moves`, from 1. */
  verdicts: Record<number, Verdict>;
  /** What the engine said about each board it has read. */
  readings: Record<string, AnalysedPosition>;
  /** What the player asked for on this board. */
  help?: "hint" | "best";
  /** The engine didn't answer. `retry` asks again. */
  failed: boolean;
  end?: EndgameEnd;
  /**
   * After a test: the first move that gave the goal away, as in `verdicts`.
   * Null when there was none.
   */
  slip?: number | "looking" | null;
}

export interface EndgameSessionOptions {
  position: EndgamePosition;
  mode: "learn" | "test";
  /** Moves that are already on the board, in engine notation. */
  moves?: string[];
  computer: {
    prepare(): Promise<void>;
    chooseMove(
      request: {
        level: "expert" | "unbeatable";
        startFen: string;
        moves: string[];
      },
      signal?: AbortSignal
    ): Promise<string>;
    close(): void;
  };
  /** Reads a board that isn't over. */
  reader: {
    read(fen: string): Promise<AnalysedPosition>;
    close(): void;
  };
  onChange?: (moves: string[], isOver: boolean) => void;
  onEnd?: (end: EndgameEnd) => void;
  /** Longer than a piece takes to slide, so one move ends before the next. */
  minReplyMs?: number;
}

/** Replays moves in engine notation. It throws if one isn't legal. */
const replay = (fen: string, moves: string[]) => {
  const chess = new Chess(fen);
  return { chess, played: moves.map((uci) => chess.move(uci)) };
};

/** One endgame against the computer, to learn it or as a test. */
export class EndgameSession {
  private chess: Chess;
  private state: EndgameState;
  private work = new AbortController();
  private readonly reading = new Map<string, Promise<AnalysedPosition>>();
  private readonly listeners = new Set<() => void>();
  private readonly options: EndgameSessionOptions;

  constructor(options: EndgameSessionOptions) {
    this.options = options;
    const { position, moves = [] } = options;
    let start;
    try {
      start = replay(position.fen, moves);
    } catch {
      // Moves from an old link or an older version of the position.
      start = replay(position.fen, []);
    }
    this.chess = start.chess;
    this.state = {
      phase: start.played.length % 2 ? "computer" : "player",
      moves: start.played,
      fen: start.chess.fen(),
      verdicts: {},
      readings: {},
      failed: false,
    };
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getState = () => this.state;

  /** Starts the engines. Call it when the screen opens. */
  open() {
    this.work = new AbortController();
    this.options.computer.prepare().catch(console.error);
    const { phase, end, slip } = this.state;
    if (end) {
      if (slip === "looking") void this.findSlip();
    } else if (phase === "player" || phase === "stopped") {
      this.readAhead();
    } else this.carryOn();
  }

  /** The game stays as it is, and `open` goes on with it. */
  close() {
    this.work.abort();
    this.reading.clear();
    this.options.computer.close();
    this.options.reader.close();
  }

  /** `uci` has to be legal. */
  play(uci: string) {
    if (this.state.phase !== "player") return;
    this.move(uci);
    this.set({
      phase: this.options.mode === "learn" ? "judging" : "computer",
      help: undefined,
    });
    this.tellChange();
    this.carryOn();
  }

  /** Learn only: back to the board after this many moves. */
  goBackTo(count: number) {
    if (this.options.mode !== "learn" || count % 2) return;
    this.restartAt(this.state.moves.slice(0, count));
  }

  /** Learn only. After a mistake, it is taken back first. */
  help(help: "hint" | "best") {
    const { phase, moves } = this.state;
    if (phase === "stopped") this.goBackTo(moves.length - 1);
    if (this.state.phase !== "player") return;
    this.set({ help });
    this.readForHelp();
  }

  startAgain() {
    this.restartAt([]);
    this.tellChange();
  }

  resign() {
    if (!this.state.end) this.finish({ passed: false, how: "resigned" });
  }

  retry() {
    if (!this.state.failed) return;
    this.set({ failed: false });
    if (this.state.phase === "player") this.readForHelp();
    else this.carryOn();
  }

  /** Without a written note, the engine has to find the move. */
  private readForHelp() {
    const { fen } = this.state;
    if (findNote(this.options.position, fen)) return;
    const { signal } = this.work;
    this.read(fen).catch((error) => {
      if (signal.aborted) return;
      console.error(error);
      this.set({ failed: true });
    });
  }

  private restartAt(moves: Move[]) {
    this.work.abort();
    this.work = new AbortController();
    this.chess = replay(
      this.options.position.fen,
      moves.map(({ lan }) => lan)
    ).chess;
    this.set({
      phase: "player",
      moves,
      fen: this.chess.fen(),
      verdicts: Object.fromEntries(
        Object.entries(this.state.verdicts).filter(
          ([ply]) => Number(ply) <= moves.length
        )
      ),
      help: undefined,
      failed: false,
      end: undefined,
      slip: undefined,
    });
    this.readAhead();
  }

  private move(uci: string) {
    const move = this.chess.move(uci);
    this.set({ moves: [...this.state.moves, move], fen: this.chess.fen() });
  }

  /** What has to happen before the player's next turn. */
  private carryOn() {
    const { signal } = this.work;
    this.settle(signal).catch((error) => {
      if (signal.aborted) return;
      console.error(error);
      this.set({ failed: true });
    });
  }

  private async settle(signal: AbortSignal) {
    const { position, mode, computer, minReplyMs = 600 } = this.options;
    const { moves, fen } = this.state;
    const isLearning = mode === "learn";
    const isOwn = moves.length % 2 === 1;

    if (isOwn) {
      const end = endByRules(this.chess, position);
      if (end?.passed) {
        if (isLearning) {
          const verdict = findMoveNote(
            position,
            moves.at(-1)!.before,
            moves.at(-1)!.san
          );
          this.judged(moves.length, verdict ?? { kind: "good" });
        }
        return this.finish(end);
      }
      if (isLearning) {
        // For the Eval bar, even if a note already knows what to say.
        if (!end) this.readAhead();
        const verdict = await this.judge(moves.length, end?.how);
        if (signal.aborted) return;
        this.judged(moves.length, verdict);
        if (verdict.kind === "mistake") return this.set({ phase: "stopped" });
      } else if (end) return this.finish(end);
      // Quietly, for the end of the test.
      else this.readAhead();

      const how = reachedOnBoard(
        this.chess,
        position,
        moves.filter((_, index) => index % 2 === 0).map(({ san }) => san)
      );
      if (how) {
        const reading = await this.read(fen);
        if (signal.aborted) return;
        if (keepsGoal(position.goal, chanceOf(reading, position.side))) {
          return this.finish({ passed: true, how });
        }
      }

      this.set({ phase: "computer" });
      const [reply] = await Promise.all([
        computer.chooseMove(
          {
            level: isLearning ? "unbeatable" : position.opponent.level,
            startFen: position.fen,
            moves: moves.map(({ lan }) => lan),
          },
          signal
        ),
        new Promise((resolve) => setTimeout(resolve, minReplyMs)),
      ]);
      if (signal.aborted) return;
      this.move(reply);
    }

    const end = endByRules(this.chess, position);
    if (end) return this.finish(end);
    this.set({ phase: "player" });
    this.tellChange();
    this.readAhead();
  }

  /** `end`: the move ended the game without reaching the goal. */
  private async judge(ply: number, end?: EndgameEnding): Promise<Verdict> {
    const { position } = this.options;
    const { moves } = this.state;
    const move = moves[ply - 1];
    const known = findMoveNote(position, move.before, move.san);
    if (known?.kind === "mistake") return known;
    if (end) return { kind: "mistake", end };
    // A written note doesn't have to wait for the engine.
    const kind = known?.kind ?? (await this.weigh(move));
    if (kind === "mistake") return { kind };
    const key = boardKey(move.after);
    const isRepeat = moves
      .slice(0, ply)
      .some(({ before }) => boardKey(before) === key);
    if (position.goal === "win" && isRepeat) return { kind: "detour" };
    return known ?? { kind };
  }

  private async weigh(move: Move): Promise<"good" | "mistake"> {
    const { goal, side } = this.options.position;
    const [before, after] = await Promise.all([
      this.read(move.before),
      this.read(move.after),
    ]);
    return givesGoalAway(goal, chanceOf(before, side), chanceOf(after, side))
      ? "mistake"
      : "good";
  }

  private judged(ply: number, verdict: Verdict) {
    this.set({ verdicts: { ...this.state.verdicts, [ply]: verdict } });
  }

  private finish(end: EndgameEnd) {
    this.work.abort();
    this.work = new AbortController();
    const isTest = this.options.mode === "test";
    this.set({
      phase: "over",
      end,
      failed: false,
      slip: isTest ? "looking" : undefined,
    });
    this.tellChange();
    this.options.onEnd?.(end);
    if (isTest) void this.findSlip();
    // For the Eval bar.
    else if (end.how === "promotion" || end.how === "bare-king") {
      this.readAhead();
    }
  }

  /** Goes through a finished test, up to the first mistake. */
  private async findSlip() {
    const { signal } = this.work;
    const { moves, end } = this.state;
    try {
      for (let ply = 1; ply <= moves.length; ply += 2) {
        const endsHere =
          ply === moves.length &&
          !end?.passed &&
          endByRules(this.chess, this.options.position)?.how;
        const verdict = await this.judge(ply, endsHere || undefined);
        if (signal.aborted) return;
        if (verdict.kind !== "mistake") continue;
        this.judged(ply, verdict);
        return this.set({ slip: ply });
      }
      this.set({ slip: null });
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      // The result stands without it.
      this.set({ slip: null });
    }
  }

  private readAhead() {
    // It is read again, and any trouble shown, once somebody waits for it.
    this.read(this.state.fen).catch(() => undefined);
  }

  private read(fen: string): Promise<AnalysedPosition> {
    const known = this.state.readings[fen];
    if (known) return Promise.resolve(known);
    const running = this.reading.get(fen);
    if (running) return running;
    const reading = this.options.reader.read(fen).then((reading) => {
      this.set({ readings: { ...this.state.readings, [fen]: reading } });
      return reading;
    });
    this.reading.set(fen, reading);
    const done = () => {
      if (this.reading.get(fen) === reading) this.reading.delete(fen);
    };
    reading.then(done, done);
    return reading;
  }

  private tellChange() {
    this.options.onChange?.(
      this.state.moves.map(({ lan }) => lan),
      !!this.state.end
    );
  }

  private set(change: Partial<EndgameState>) {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
}
