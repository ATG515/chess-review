import type { GameAnalysis, GameId, GameRecord } from "@/core";
import type { GameMeasures } from "./measureGame";

export interface MeasureRequest {
  key: string;
  game: GameRecord;
  analysis: GameAnalysis;
}

export interface MeasureReply {
  key: string;
  measures?: GameMeasures;
}

export type StatsWorker = Pick<Worker, "postMessage" | "terminate"> & {
  onmessage: ((event: MessageEvent<MeasureReply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
};

/**
 * Measures checked games in a worker and remembers each result, so call it
 * again with every game whenever a new analysis is ready. Games that can't be
 * measured are missing from the result.
 */
export const createGameMeasurer = (createWorker: () => StatsWorker) => {
  const known = new Map<string, Promise<GameMeasures | undefined>>();
  const waiting = new Map<
    string,
    {
      resolve: (measures?: GameMeasures) => void;
      reject: (error: Error) => void;
    }
  >();
  let worker: StatsWorker | undefined;

  const stopWorker = () => {
    worker?.terminate();
    worker = undefined;
  };

  const startWorker = (): StatsWorker => {
    const started = createWorker();
    started.onmessage = ({ data }) => {
      waiting.get(data.key)?.resolve(data.measures);
      waiting.delete(data.key);
      if (!waiting.size) stopWorker();
    };
    started.onerror = () => {
      for (const [key, { reject }] of waiting) {
        known.delete(key);
        reject(new Error("The statistics couldn't be worked out"));
      }
      waiting.clear();
      stopWorker();
    };
    return started;
  };

  const measure = (game: GameRecord, analysis: GameAnalysis) => {
    const { preset, version, analysedAt } = analysis;
    const key = [game.id, game.userSide, preset, version, analysedAt].join();

    let result = known.get(key);
    if (!result) {
      result = new Promise((resolve, reject) => {
        waiting.set(key, { resolve, reject });
      });
      known.set(key, result);
      worker ??= startWorker();
      worker.postMessage({ key, game, analysis } satisfies MeasureRequest);
    }
    return result;
  };

  return async (
    items: { game: GameRecord; analysis: GameAnalysis }[]
  ): Promise<Map<GameId, GameMeasures>> => {
    const measured = await Promise.all(
      items.map(({ game, analysis }) => measure(game, analysis))
    );
    return new Map(
      measured.flatMap((measures) =>
        measures ? [[measures.gameId, measures]] : []
      )
    );
  };
};

export const measureGames = createGameMeasurer(
  () => new Worker(new URL("./worker.ts", import.meta.url))
);
