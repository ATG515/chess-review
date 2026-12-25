import type { GameId, GameRecord, TimeClass } from "@/core";
import {
  type GameMeasures,
  GAMES_NEEDED,
  getCheckedGames,
  MOST_IN_PATTERNS,
} from "@/lib/stats";
import type { GameChecksState } from "./gameChecks";

/** During a big check, the statistics move on in steps of this many games. */
export const BATCH_GAMES = 100;

/** The games that the statistics are from while more are being checked. */
export interface Batch {
  /** 100, 200, 300 and so on. */
  size: number;
  measures: ReadonlyMap<GameId, GameMeasures>;
}

/** How many games the statistics may use once this many are checked. */
export const getBatchSize = (checked: number) =>
  Math.floor(checked / BATCH_GAMES) * BATCH_GAMES;

/** How many games have to be checked before the statistics change next. */
export const getNextBatch = ({ batch, toCheck }: GameChecksState) =>
  Math.min((batch?.size ?? 0) + BATCH_GAMES, toCheck);

export const isRunning = ({ phase }: Pick<GameChecksState, "phase">) =>
  phase === "idle" ||
  phase === "collecting" ||
  phase === "checking" ||
  phase === "finishing";

/**
 * Which games the statistics are from during a big check, so that they don't
 * change with every game. Undefined when every checked game counts, or when
 * there aren't enough for the first statistics.
 */
export const findBatch = (
  { phase, batch }: Pick<GameChecksState, "phase" | "batch">,
  games: GameRecord[],
  measures: ReadonlyMap<GameId, GameMeasures>,
  timeClass?: TimeClass | null
): Batch | undefined => {
  if (!isRunning({ phase })) return undefined;
  if (batch) return batch;
  // Right after opening the app, the job hasn't got to the checks yet. It will
  // come to the same games.
  if (phase !== "idle" && phase !== "collecting") return undefined;
  const { checked, played } = getCheckedGames(games, measures, timeClass);
  const missing = Math.min(played, MOST_IN_PATTERNS) - checked.length;
  const size = getBatchSize(checked.length);
  if (!size || missing < GAMES_NEEDED) return undefined;
  return {
    size,
    measures: new Map(
      checked.slice(-size).map((item) => [item.game.id, item.measures])
    ),
  };
};
