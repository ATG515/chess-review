import { useCallback, useSyncExternalStore } from "react";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** "in a few seconds", "in a minute" or "in 5 minutes". */
export const describeWait = (ms: number): string => {
  if (ms <= 20 * SECOND) return "in a few seconds";
  const minutes = Math.ceil(ms / MINUTE);
  return minutes === 1 ? "in a minute" : `in ${minutes} minutes`;
};

const everySecond = (onTick: () => void) => {
  const timer = setInterval(onTick, SECOND);
  return () => clearInterval(timer);
};
const never = () => () => {};

/**
 * How long until a chess site may be asked again, in words, or undefined once
 * it may. Asking earlier fails straight away, so the button waits too.
 */
export const useRetryWait = (
  retryAt: number | undefined
): string | undefined => {
  const read = useCallback(() => {
    const left = (retryAt ?? 0) - Date.now();
    return left > 0 ? describeWait(left) : undefined;
  }, [retryAt]);
  return useSyncExternalStore(
    retryAt === undefined ? never : everySecond,
    read,
    () => undefined
  );
};
