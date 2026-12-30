import type Lenis from "lenis";
import { useEffect } from "react";
import { announceScroll } from "./followScroll";

let smooth: Lenis | undefined;

type WheelGuard = (deltaY: number, at: number) => boolean;
const guards = new Set<WheelGuard>();

/** Eases the mouse wheel. Touch screens keep their own feel. */
export function useSmoothScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let isGone = false;
    void import("lenis").then(({ default: Lenis }) => {
      if (isGone) return;
      smooth = new Lenis({
        autoRaf: true,
        virtualScroll: ({ deltaX, deltaY, event }) => {
          const isSideways = Math.abs(deltaX) > Math.abs(deltaY);
          if (event.type !== "wheel" || event.ctrlKey || isSideways) {
            return true;
          }
          const isTaken = [...guards].some((take) =>
            take(deltaY, event.timeStamp)
          );
          if (isTaken && event.cancelable) event.preventDefault();
          return !isTaken;
        },
      });
      smooth.on("scroll", announceScroll);
    });
    return () => {
      isGone = true;
      smooth?.destroy();
      smooth = undefined;
    };
  }, []);
}

/** Lets a part of the page answer the wheel itself, by returning true. */
export function guardWheel(guard: WheelGuard) {
  guards.add(guard);
  return () => void guards.delete(guard);
}

/** Where the page is, or where the smooth scroll is taking it. */
export const scrollGoal = () => smooth?.targetScroll ?? window.scrollY;

/** Takes the page to `top`, and says when it is there. */
export function glideTo(top: number, onDone: () => void) {
  if (!smooth) {
    window.scrollTo({ top, behavior: "smooth" });
    setTimeout(onDone, 700);
    return;
  }
  smooth.scrollTo(top, {
    duration: 0.7,
    easing: (t) => 1 - (1 - t) ** 4,
    lock: true,
    force: true,
    onComplete: onDone,
  });
}
