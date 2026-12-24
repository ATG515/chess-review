import { useSyncExternalStore } from "react";
import { progress } from "@/lib/progress";
import { isPeriod, NO_CHOICE, type Period } from "./period";

const SETTING = "period";

let current: Period | undefined;
let stopWatching: (() => void) | undefined;
const listeners = new Set<() => void>();

const set = (next: Period) => {
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
};

/** Reads what is saved right now. */
export const readPeriod = async (): Promise<Period> => {
  const saved = await progress.getSetting<string>(SETTING);
  const period = isPeriod(saved) ? saved : NO_CHOICE;
  set(period);
  return period;
};

export const savePeriod = async (period: Period) => {
  await progress.saveSetting(SETTING, period);
  set(period);
};

const watch = (listener: () => void) => {
  listeners.add(listener);
  if (!stopWatching) {
    const readAgain = () => void readPeriod().catch(() => set(NO_CHOICE));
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

/** Undefined until it has been read. */
export const usePeriod = () =>
  useSyncExternalStore(
    watch,
    () => current,
    () => undefined
  );
