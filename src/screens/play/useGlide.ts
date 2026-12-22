import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

interface Box {
  left: number;
  top: number;
  width: number;
}

/**
 * When the layout changes, the element glides from its old place and size to
 * the new ones. Only its transform moves, so it stays smooth.
 */
export function useGlide(ref: RefObject<HTMLElement | null>, layout: string) {
  const last = useRef<{ layout: string; box: Box }>(undefined);

  // Keeps the last place up to date without measuring on every move.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      if (last.current) last.current.box = measure(element);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    let current = true;
    // The frame around the screen changes just after this, before anything is
    // drawn, so the new place is only known then.
    queueMicrotask(() => {
      if (!current) return;
      const before = last.current;
      const box = measure(element);
      last.current = { layout, box };
      if (!before || before.layout === layout) return;
      const scrolled = window.scrollY;
      window.scrollTo({ top: 0, behavior: "instant" });
      if (!before.box.width || !box.width) return;
      const style = getComputedStyle(element);
      const x = before.box.left - box.left;
      const y = before.box.top - scrolled - box.top;
      const scale = before.box.width / box.width;
      element.animate(
        [
          {
            transformOrigin: "0 0",
            transform: `translate(${x}px, ${y}px) scale(${scale})`,
          },
          { transformOrigin: "0 0", transform: "none" },
        ],
        {
          duration: toMs(style.getPropertyValue("--motion-panel")),
          easing: style.getPropertyValue("--ease-standard") || "ease",
        }
      );
    });
    return () => {
      current = false;
    };
  }, [ref, layout]);
}

/** Its place on the page, leaving out any movement that is still going on. */
function measure(element: HTMLElement): Box {
  let left = 0;
  let top = 0;
  let at: HTMLElement | null = element;
  while (at) {
    left += at.offsetLeft;
    top += at.offsetTop;
    at = at.offsetParent as HTMLElement | null;
  }
  return { left, top, width: element.offsetWidth };
}

/** Browsers may give a time in either unit. */
const toMs = (time: string) =>
  parseFloat(time) * (time.trim().endsWith("ms") ? 1 : 1000) || 0;
