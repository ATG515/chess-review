import { ENGINE_PATH } from "@/lib/engine/stockfish";
import { getEngineWorker } from "@/lib/engine/worker";
import { EngineWorker } from "@/types/engine";
import { getLevel, LevelStrength } from "./levels";
import { LevelId } from "./types";
import { chooseWeakMove, readMoveScores, WEAK_PLAY_DEPTH } from "./weakPlay";

/** More than the most legal moves a position can have, so none is left out. */
const EVERY_MOVE = 250;

export interface MoveRequest {
  level: LevelId;
  startFen: string;
  /** Every move so far in UCI form, so the engine can see repetitions. */
  moves: readonly string[];
}

interface Options {
  createWorker?: (enginePath: string) => EngineWorker;
  random?: () => number;
  /** How long the engine may take to download and start. */
  startTimeoutMs?: number;
  /** How long one move may take before the engine counts as stuck. */
  moveTimeoutMs?: number;
}

/**
 * The computer's side of a game. The engine runs in its own web worker, apart
 * from the one used for analysis, so neither the page nor a running analysis
 * is held up. If the engine gets stuck, the next request starts a new one.
 */
export class ComputerPlayer {
  private worker?: EngineWorker;
  private starting?: Promise<EngineWorker>;
  private lastRequest: Promise<unknown> = Promise.resolve();
  private readonly createWorker: (enginePath: string) => EngineWorker;
  private readonly random: () => number;
  private readonly startTimeoutMs: number;
  private readonly moveTimeoutMs: number;

  constructor({
    createWorker = getEngineWorker,
    random = Math.random,
    startTimeoutMs = 60_000,
    moveTimeoutMs = 15_000,
  }: Options = {}) {
    this.createWorker = createWorker;
    this.random = random;
    this.startTimeoutMs = startTimeoutMs;
    this.moveTimeoutMs = moveTimeoutMs;
  }

  /** Starts the engine early, so that the first move doesn't wait for it. */
  public async prepare(): Promise<void> {
    await this.getWorker();
  }

  /**
   * The computer's move in UCI form. Requests are answered one at a time.
   * An aborted request rejects with the signal's reason.
   */
  public chooseMove(
    request: MoveRequest,
    signal?: AbortSignal
  ): Promise<string> {
    const answer = this.lastRequest.then(() => this.think(request, signal));
    this.lastRequest = answer.catch(() => undefined);
    return answer;
  }

  public close(): void {
    const { worker } = this;
    this.worker = undefined;
    this.starting = undefined;
    // A request to the old engine may never be answered. Don't wait for it.
    this.lastRequest = Promise.resolve();
    worker?.terminate();
  }

  private async think(
    { level, startFen, moves }: MoveRequest,
    signal?: AbortSignal
  ): Promise<string> {
    signal?.throwIfAborted();
    const worker = await this.getWorker();
    signal?.throwIfAborted();

    const { strength } = getLevel(level);
    const stop = () => worker.uci("stop");
    signal?.addEventListener("abort", stop);

    try {
      const output = await this.ask(
        worker,
        [
          ...getStrengthOptions(strength),
          `position fen ${startFen}${moves.length ? ` moves ${moves.join(" ")}` : ""}`,
          getSearchCommand(strength),
        ],
        "bestmove",
        this.moveTimeoutMs
      );
      signal?.throwIfAborted();

      const move =
        strength.type === "weakened"
          ? chooseWeakMove(readMoveScores(output), {
              rating: strength.rating,
              lastMoveTo: moves.at(-1)?.slice(2, 4),
              random: this.random,
            })
          : output.at(-1)?.split(" ")[1];
      if (!move || move === "(none)") throw new Error("The engine has no move");
      return move;
    } finally {
      signal?.removeEventListener("abort", stop);
    }
  }

  private getWorker(): Promise<EngineWorker> {
    if (this.starting) return this.starting;

    const starting = this.startWorker();
    this.starting = starting;
    // After a failed start, the next request begins again from nothing.
    starting.catch(() => {
      if (this.starting === starting) this.close();
    });
    return starting;
  }

  private async startWorker(): Promise<EngineWorker> {
    const worker = this.createWorker(ENGINE_PATH);
    this.worker = worker;
    await this.ask(worker, ["uci"], "uciok", this.startTimeoutMs);
    await this.ask(
      worker,
      ["ucinewgame", "isready"],
      "readyok",
      this.startTimeoutMs
    );
    return worker;
  }

  private ask(
    worker: EngineWorker,
    commands: string[],
    finalMessage: string,
    timeoutMs: number
  ): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const output: string[] = [];

      const timeout = setTimeout(() => {
        worker.listen = () => null;
        if (this.worker === worker) this.close();
        reject(new Error("The chess engine didn't answer"));
      }, timeoutMs);

      worker.listen = (line) => {
        output.push(line);
        if (!line.startsWith(finalMessage)) return;
        clearTimeout(timeout);
        worker.listen = () => null;
        resolve(output);
      };

      for (const command of commands) worker.uci(command);
    });
  }
}

const getStrengthOptions = (strength: LevelStrength): string[] => {
  const multiPv = strength.type === "weakened" ? EVERY_MOVE : 1;
  const isLimited = strength.type === "engineElo";

  return [
    `setoption name MultiPV value ${multiPv}`,
    `setoption name UCI_LimitStrength value ${isLimited}`,
    ...(isLimited ? [`setoption name UCI_Elo value ${strength.elo}`] : []),
  ];
};

const getSearchCommand = (strength: LevelStrength): string =>
  strength.type === "weakened"
    ? `go depth ${WEAK_PLAY_DEPTH}`
    : `go nodes ${strength.nodes} movetime ${strength.maxMs}`;
