import { useSyncExternalStore } from "react";
import { progress } from "@/lib/progress";

/**
 * A choice that is saved with the player's progress, and that several screens
 * follow at once. `parse` turns what was saved into a choice, or into the one
 * to use when nothing is.
 */
export const createSavedChoice = <T extends string | null>(
  setting: string,
  parse: (saved: unknown) => T
) => {
  let current: T | undefined;
  let stopWatching: (() => void) | undefined;
  const listeners = new Set<() => void>();

  const set = (next: T) => {
    if (next === current) return;
    current = next;
    listeners.forEach((listener) => listener());
  };

  /** Reads what is saved right now. */
  const read = async (): Promise<T> => {
    const choice = parse(await progress.getSetting<string>(setting));
    set(choice);
    return choice;
  };

  const save = async (choice: T & string) => {
    await progress.saveSetting(setting, choice);
    set(choice);
  };

  const watch = (listener: () => void) => {
    listeners.add(listener);
    if (!stopWatching) {
      const readAgain = () => void read().catch(() => set(parse(undefined)));
      // An empty list means that logging in or out may have changed everything.
      const stopGames = progress.subscribe((ids) => {
        if (!ids.length) readAgain();
      });
      // Another device may have chosen something else.
      const stopState = progress.watchState(() => {
        if (progress.getState().status !== "syncing") readAgain();
      });
      stopWatching = () => {
        stopGames();
        stopState();
      };
      readAgain();
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size) return;
      stopWatching?.();
      stopWatching = undefined;
    };
  };

  // Not inside the hook: the React compiler moves functions written there out
  // of this one, where `current` doesn't exist.
  const getCurrent = () => current;
  const getOnServer = () => undefined;

  /** Undefined until it has been read. */
  const useChoice = () => useSyncExternalStore(watch, getCurrent, getOnServer);

  return { read, save, useChoice };
};
