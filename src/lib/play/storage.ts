import type { GameRecord } from "@/core";
import { ComputerGame } from "./types";

/**
 * What must survive a reload or a closed tab: the game being played, and
 * finished games that haven't reached Review games yet.
 */
export interface PlayStorage {
  loadCurrent(): ComputerGame | undefined;
  saveCurrent(game: ComputerGame | undefined): void;
  loadUnsaved(): GameRecord[];
  saveUnsaved(games: GameRecord[]): void;
}

const CURRENT_KEY = "computer-game:current";
const UNSAVED_KEY = "computer-game:unsaved";
/** Raise this when the stored shape changes. Older data is then ignored. */
const VERSION = 1;

export const createBrowserStorage = (
  getStorage: () => Storage = () => window.localStorage
): PlayStorage => {
  const read = (key: string) => {
    try {
      const stored = JSON.parse(getStorage().getItem(key) ?? "null");
      return stored?.version === VERSION ? stored.value : undefined;
    } catch {
      return undefined;
    }
  };

  // Storage can be full or blocked. The game itself can still go on.
  const write = (key: string, value: unknown) => {
    try {
      if (value === undefined) getStorage().removeItem(key);
      else {
        getStorage().setItem(key, JSON.stringify({ version: VERSION, value }));
      }
    } catch (error) {
      console.error(error);
    }
  };

  return {
    loadCurrent: () => read(CURRENT_KEY),
    saveCurrent: (game) => write(CURRENT_KEY, game),
    loadUnsaved: () => read(UNSAVED_KEY) ?? [],
    saveUnsaved: (games) =>
      write(UNSAVED_KEY, games.length ? games : undefined),
  };
};
