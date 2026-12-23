import { useSyncExternalStore } from "react";
import { analyseGame } from "@/lib/engine/analyseGame";
import { isMobileDevice } from "@/lib/engine/shared";
import { createStockfish } from "@/lib/engine/stockfish";
import { findPlayer, loadGames } from "@/lib/games";
import { progress } from "@/lib/progress";
import { measureGames } from "@/lib/stats";
import { GameChecks } from "./gameChecks";

/** Each engine takes one core and about 100 MB. One core stays free. */
const countEngines = () =>
  Math.max(
    1,
    Math.min((navigator.hardwareConcurrency ?? 2) - 1, isMobileDevice() ? 2 : 4)
  );

/** The app's one download-and-check job. */
export const gameChecks = new GameChecks({
  findPlayer,
  loadGames,
  progress,
  createEngine: createStockfish,
  analyseGame,
  measureGames,
  countEngines,
});

export const useGameChecks = () =>
  useSyncExternalStore(
    gameChecks.watch,
    gameChecks.getState,
    gameChecks.getState
  );

export {
  readCurrentAccount,
  removeAccount,
  saveCurrentAccount,
  switchAccount,
  useCurrentAccount,
} from "./currentAccount";
export type {
  FoundPlayer,
  GameChecksPhase,
  GameChecksState,
} from "./gameChecks";
