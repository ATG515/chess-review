import { useEffect, useRef, useSyncExternalStore } from "react";
import { analyseGame } from "@/lib/engine/analyseGame";
import { isMobileDevice } from "@/lib/engine/shared";
import { createStockfish } from "@/lib/engine/stockfish";
import { findPlayer, loadGames } from "@/lib/games";
import { progress } from "@/lib/progress";
import { getPeriodStart, readPeriod } from "../period";
import { measureSavedGames } from "../saved-games/measureSavedGames";
import { toAccountsKey } from "../sites";
import { readTimeClass } from "../time-class";
import { useCurrentAccount } from "./currentAccount";
import { GameChecks } from "./gameChecks";

/** Each engine takes one core and about 100 MB. One core stays free. */
const countEngines = () =>
  Math.max(
    1,
    Math.min((navigator.hardwareConcurrency ?? 2) - 1, getMostEngines())
  );

const getMostEngines = () => {
  if (isMobileDevice()) return 2;
  // In GB, and 8 at most. Only some browsers say.
  const { deviceMemory = 8 } = navigator as { deviceMemory?: number };
  return deviceMemory < 8 ? 4 : 6;
};

/**
 * What one engine needs for a game, on a slow computer (2.1 GHz). It belongs to
 * the "quick" preset, so measure it again when that changes.
 */
const MS_PER_GAME = 22_000;
/** Not measured. A phone's cores get slower when they are warm. */
const PHONE_FACTOR = 1.5;

/** A guess before anything is checked on this device. In a browser only. */
export const getMsPerGame = () =>
  (MS_PER_GAME * (isMobileDevice() ? PHONE_FACTOR : 1)) / countEngines();

/** The app's one download-and-check job. */
export const gameChecks = new GameChecks({
  findPlayer,
  loadGames,
  progress,
  createEngine: createStockfish,
  analyseGame,
  measureGames: measureSavedGames,
  countEngines,
  getPeriodStart: async () => getPeriodStart(await readPeriod()),
  getTimeClass: readTimeClass,
});

export const useGameChecks = () =>
  useSyncExternalStore(
    gameChecks.watch,
    gameChecks.getState,
    gameChecks.getState
  );

/** Gets and checks new games of the accounts shown while a screen is open. */
export const useStartChecks = () => {
  const { shown } = useCurrentAccount();
  // Not the list: it is a new one whenever the player's ratings change.
  const key = toAccountsKey(shown);
  const latest = useRef(shown);
  useEffect(() => {
    latest.current = shown;
  });
  useEffect(() => {
    if (key) gameChecks.start(latest.current);
  }, [key]);
};

export {
  addAccount,
  ALL_ACCOUNTS,
  readCurrentAccount,
  removeAccount,
  switchAccount,
  useCurrentAccount,
} from "./currentAccount";
export {
  type Batch,
  BATCH_GAMES,
  findBatch,
  getNextBatch,
  isRunning,
} from "./batches";
export { useCountedGames } from "./useCountedGames";
export { MOST_SAVED_GAMES } from "./gameChecks";
export type {
  FoundPlayer,
  GameChecksPhase,
  GameChecksState,
} from "./gameChecks";
