import type { AnalysedPosition } from "@/core";
import { analyseBoard } from "@/lib/engine/analyseGame";
import { createStockfish } from "@/lib/engine/stockfish";
import type { UciEngine } from "@/lib/engine/uciEngine";

/** A board takes about a second. After this long, the engine counts as stuck. */
const TIMEOUT_MS = 20_000;
/** The engine may still have to be downloaded. */
const START_TIMEOUT_MS = 60_000;

const inTime = <T>(work: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error("The chess engine didn't answer")),
        ms
      );
    }),
  ]).finally(() => clearTimeout(timer));
};

/** Reads boards one after the other. After trouble, the next gets a new engine. */
export class BoardReader {
  private engine?: Promise<UciEngine>;
  private last: Promise<unknown> = Promise.resolve();

  read(fen: string): Promise<AnalysedPosition> {
    const reading = this.last.then(async () => {
      try {
        this.engine ??= createStockfish();
        const engine = await inTime(this.engine, START_TIMEOUT_MS);
        return await inTime(analyseBoard(engine, fen), TIMEOUT_MS);
      } catch (error) {
        this.stop();
        throw error;
      }
    });
    this.last = reading.catch(() => undefined);
    return reading;
  }

  close() {
    this.stop();
    this.last = Promise.resolve();
  }

  private stop() {
    const { engine } = this;
    this.engine = undefined;
    engine?.then(
      (running) => running.shutdown(),
      () => undefined
    );
  }
}
