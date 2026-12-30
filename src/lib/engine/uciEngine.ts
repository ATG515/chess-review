import { EngineName } from "@/types/enums";
import { EvaluateGameParams, GameEval, PositionEval } from "@/types/eval";
import {
  addDeeperLine,
  getResultProperty,
  parseEvaluationResults,
} from "./helpers/parseResults";
import { computeAccuracy } from "./helpers/accuracy";
import { getIsStalemate, getWhoIsCheckmated } from "../chess";
import {
  getCloseCalls,
  getMovesClassification,
} from "./helpers/moveClassification";
import { computeEstimatedElo } from "./helpers/estimateElo";
import { EngineWorker, WorkerJob } from "@/types/engine";
import { getEngineWorker, sendCommandsToWorker, splitSearches } from "./worker";
import {
  ANALYSIS_PRESETS,
  ANALYSIS_VERSIONS,
  CLOSE_CALL_SEARCHES,
  type Search,
} from "./presets";

export class UciEngine {
  public readonly name: EngineName;
  private workers: EngineWorker[] = [];
  private workerQueue: WorkerJob[] = [];
  private isReady = false;
  private enginePath: string;
  private createWorker: (enginePath: string) => EngineWorker;
  private elo: number | undefined = undefined;

  private constructor(
    engineName: EngineName,
    enginePath: string,
    createWorker: UciEngine["createWorker"]
  ) {
    this.name = engineName;
    this.enginePath = enginePath;
    this.createWorker = createWorker;
  }

  public static async create(
    engineName: EngineName,
    enginePath: string,
    createWorker: UciEngine["createWorker"] = getEngineWorker
  ): Promise<UciEngine> {
    const engine = new UciEngine(engineName, enginePath, createWorker);

    await engine.addNewWorker();
    engine.isReady = true;

    return engine;
  }

  private acquireWorker(): EngineWorker | undefined {
    for (const worker of this.workers) {
      if (!worker.isReady) continue;

      worker.isReady = false;
      return worker;
    }

    return undefined;
  }

  private async releaseWorker(worker: EngineWorker) {
    const nextJob = this.workerQueue.shift();
    if (!nextJob) {
      worker.isReady = true;
      return;
    }

    const res = await sendCommandsToWorker(
      worker,
      nextJob.commands,
      nextJob.finalMessage,
      nextJob.onNewMessage
    );

    this.releaseWorker(worker);
    nextJob.resolve(res);
  }

  private async setElo(elo: number) {
    if (elo === this.elo) return;

    if (elo < 1320 || elo > 3190) {
      throw new Error(`Invalid Elo value : ${elo}`);
    }

    await this.sendCommandsToEachWorker(
      ["setoption name UCI_LimitStrength value true", "isready"],
      "readyok"
    );

    await this.sendCommandsToEachWorker(
      [`setoption name UCI_Elo value ${elo}`, "isready"],
      "readyok"
    );

    this.elo = elo;
  }

  public getIsReady(): boolean {
    return this.isReady;
  }

  private throwErrorIfNotReady() {
    if (!this.isReady) {
      throw new Error(`${this.name} is not ready`);
    }
  }

  public shutdown(): void {
    this.isReady = false;
    this.workerQueue = [];

    for (const worker of this.workers) {
      this.terminateWorker(worker);
    }
    this.workers = [];
  }

  private terminateWorker(worker: EngineWorker) {
    worker.isReady = false;
    worker.uci("quit");
    worker.terminate();
  }

  public async stopAllCurrentJobs(): Promise<void> {
    const abandonedJobs = [...this.workerQueue];
    this.workerQueue = [];

    for (const worker of this.workers) {
      worker.listen = () => null;
    }

    for (const job of abandonedJobs) {
      job.resolve([]);
    }

    await this.sendCommandsToEachWorker(["stop", "isready"], "readyok");

    for (const worker of this.workers) {
      this.releaseWorker(worker);
    }
  }

  private async sendCommands(
    commands: string[],
    finalMessage: string,
    onNewMessage?: (messages: string[]) => void
  ): Promise<string[]> {
    const worker = this.acquireWorker();

    if (!worker) {
      return new Promise((resolve) => {
        this.workerQueue.push({
          commands,
          finalMessage,
          onNewMessage,
          resolve,
        });
      });
    }

    const res = await sendCommandsToWorker(
      worker,
      commands,
      finalMessage,
      onNewMessage
    );

    this.releaseWorker(worker);
    return res;
  }

  private async sendCommandsToEachWorker(
    commands: string[],
    finalMessage: string,
    onNewMessage?: (messages: string[]) => void
  ): Promise<void> {
    await Promise.all(
      this.workers.map(async (worker) => {
        await sendCommandsToWorker(
          worker,
          commands,
          finalMessage,
          onNewMessage
        );
        this.releaseWorker(worker);
      })
    );
  }

  private async addNewWorker() {
    const worker = this.createWorker(this.enginePath);

    await sendCommandsToWorker(worker, ["uci"], "uciok");
    await sendCommandsToWorker(worker, ["ucinewgame", "isready"], "readyok");

    this.workers.push(worker);
    this.releaseWorker(worker);
  }

  private async setWorkersNb(workersNb: number) {
    if (workersNb === this.workers.length) return;

    if (workersNb < 1) {
      throw new Error(
        `Number of workers must be greater than 0, got ${workersNb} instead`
      );
    }

    if (workersNb < this.workers.length) {
      const workersToRemove = this.workers.slice(workersNb);
      this.workers = this.workers.slice(0, workersNb);

      for (const worker of workersToRemove) {
        this.terminateWorker(worker);
      }
      return;
    }

    const workersNbToCreate = workersNb - this.workers.length;

    await Promise.all(
      new Array(workersNbToCreate).fill(0).map(() => this.addNewWorker())
    );
  }

  public async evaluateGame({
    fens,
    uciMoves,
    preset = "standard",
    setEvaluationProgress,
    playersRatings,
    levels,
    workersNb = 1,
    finished,
    onPosition,
  }: EvaluateGameParams): Promise<GameEval> {
    this.throwErrorIfNotReady();
    this.isReady = false;
    setEvaluationProgress?.(1);

    await this.setWorkersNb(workersNb);

    const positions: PositionEval[] = new Array(fens.length);
    let completed = 0;

    const updateEval = (index: number, positionEval: PositionEval) => {
      completed++;
      positions[index] = positionEval;
      const progress = completed / fens.length;
      setEvaluationProgress?.(99 - Math.exp(-4 * progress) * 99);
      onPosition?.(completed, fens.length);
    };

    await Promise.all(
      fens.map(async (fen, i) => {
        const whoIsCheckmated = getWhoIsCheckmated(fen);
        if (whoIsCheckmated) {
          updateEval(i, {
            lines: [
              {
                pv: [],
                depth: 0,
                multiPv: 1,
                mate: whoIsCheckmated === "w" ? -1 : 1,
              },
            ],
          });
          return;
        }

        const isStalemate = getIsStalemate(fen);
        if (isStalemate) {
          updateEval(i, {
            lines: [
              {
                pv: [],
                depth: 0,
                multiPv: 1,
                cp: 0,
              },
            ],
          });
          return;
        }

        const result =
          finished?.get(fen) ??
          (await this.evaluatePosition(fen, ANALYSIS_PRESETS[preset]));
        finished?.set(fen, result);
        updateEval(i, result);
      })
    );

    const longerLook = CLOSE_CALL_SEARCHES[preset];
    if (longerLook) {
      await Promise.all(
        getCloseCalls(positions, uciMoves, fens, levels).map(async (i) => {
          const { bestMove, hadLongerLook } = positions[i];
          // Without a best move the game is over there.
          if (!bestMove || hadLongerLook) return;
          positions[i] = {
            ...(await this.evaluatePosition(fens[i], longerLook)),
            hadLongerLook: true,
          };
          finished?.set(fens[i], positions[i]);
          onPosition?.(completed, fens.length);
        })
      );
    }

    await this.setWorkersNb(1);
    this.isReady = true;

    const positionsWithClassification = getMovesClassification(
      positions,
      uciMoves,
      fens,
      levels
    );
    const blackStarts = fens[0].split(" ")[1] === "b";
    const accuracy = computeAccuracy(positions, blackStarts);
    const estimatedElo = computeEstimatedElo(
      positions,
      playersRatings?.white,
      playersRatings?.black,
      blackStarts
    );

    return {
      positions: positionsWithClassification,
      estimatedElo,
      accuracy,
      settings: {
        engine: this.name,
        date: new Date().toISOString(),
        version: ANALYSIS_VERSIONS[preset],
        preset,
      },
    };
  }

  /** Reads one board that isn't over. */
  public async evaluatePosition(
    fen: string,
    searches: Search[]
  ): Promise<PositionEval> {
    // "ucinewgame" clears the engine's memory. Without it, the result would
    // depend on which positions this worker happened to look at before.
    const results = await this.sendCommands(
      [
        "ucinewgame",
        ...searches.flatMap(({ nodes, multiPv }) => [
          `setoption name MultiPV value ${multiPv}`,
          `position fen ${fen}`,
          `go nodes ${nodes}`,
        ]),
      ],
      "bestmove"
    );

    return splitSearches(results)
      .map((messages) => parseEvaluationResults(messages, fen))
      .reduce(addDeeperLine, { lines: [] });
  }

  public async getEngineNextMove(
    fen: string,
    elo: number,
    depth = 16
  ): Promise<string | undefined> {
    this.throwErrorIfNotReady();

    await this.stopAllCurrentJobs();
    await this.setElo(elo);

    const results = await this.sendCommands(
      [`position fen ${fen}`, `go depth ${depth}`],
      "bestmove"
    );

    const moveResult = results.find((result) => result.startsWith("bestmove"));
    const move = getResultProperty(moveResult ?? "", "bestmove");
    if (!move) {
      throw new Error("No move found");
    }

    return move === "(none)" ? undefined : move;
  }
}
