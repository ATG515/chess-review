import { useSyncExternalStore } from "react";

let query: MediaQueryList | undefined;
const desktop = () =>
  (query ??= matchMedia(
    `(min-width: ${getComputedStyle(document.documentElement).getPropertyValue("--breakpoint-desktop") || "80rem"})`
  ));

const subscribe = (onChange: () => void) => {
  desktop().addEventListener("change", onChange);
  return () => desktop().removeEventListener("change", onChange);
};

/** Whether the panel sits beside the board. */
export const useIsDesktop = () =>
  useSyncExternalStore(
    subscribe,
    () => desktop().matches,
    () => true
  );
