import { useEffect, useRef, useSyncExternalStore } from "react";
import { analyseGame } from "@/lib/engine/analyseGame";
import { isMobileDevice } from "@/lib/engine/shared";
import { createStockfish } from "@/lib/engine/stockfish";
import { findPlayer, loadGames } from "@/lib/games";
import { progress } from "@/lib/progress";
import { measureSavedGames } from "../saved-games/measureSavedGames";
import { toAccountsKey } from "../sites";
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

/** The app's one download-and-check job. */
export const gameChecks = new GameChecks({
  findPlayer,
  loadGames,
  progress,
  createEngine: createStockfish,
  analyseGame,
  measureGames: measureSavedGames,
  countEngines,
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
export type {
  FoundPlayer,
  GameChecksPhase,
  GameChecksState,
} from "./gameChecks";
