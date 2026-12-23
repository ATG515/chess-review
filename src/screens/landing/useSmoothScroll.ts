import { useEffect } from "react";

/** Eases the mouse wheel. Touch screens and trackpad gestures keep their own feel. */
export function useSmoothScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stop: (() => void) | undefined;
    let isGone = false;
    void import("lenis").then(({ default: Lenis }) => {
      if (isGone) return;
      const scroll = new Lenis({ autoRaf: true });
      stop = () => scroll.destroy();
    });
    return () => {
      isGone = true;
      stop?.();
    };
  }, []);
}
