import { flushSync } from "react-dom";
import { motionTime, standardEase } from "./motionTime";

const SLIDE = "slide-layout";

/**
 * Makes a change that opens or closes something, and lets everything marked
 * `data-slide` glide to its new place instead of jumping. Heights change at
 * once and only `transform` moves, so it stays smooth on a slow phone.
 */
export function slideLayout(change: () => void) {
  const before = new Map(
    getSlides().map((element) => [element, getTop(element)])
  );
  flushSync(change);

  const slides = getSlides();
  // Read where things end up, not where an earlier slide has got to.
  for (const element of slides) {
    for (const animation of element.getAnimations()) {
      if (animation.id === SLIDE) animation.cancel();
    }
  }
  const moved = new Map(
    slides.map((element) => {
      const top = getTop(element);
      return [element, (before.get(element) ?? top) - top];
    })
  );

  const options = { duration: motionTime("panel"), easing: standardEase() };
  if (!options.duration) return;
  for (const [element, distance] of moved) {
    // One inside another already moves with it.
    const outer = element.parentElement?.closest<HTMLElement>("[data-slide]");
    const own = distance - ((outer && moved.get(outer)) ?? 0);
    if (Math.abs(own) < 1) continue;
    element.animate(
      [{ transform: `translateY(${own}px)` }, { transform: "none" }],
      { ...options, id: SLIDE }
    );
  }
}

const getSlides = () => [
  ...document.querySelectorAll<HTMLElement>("[data-slide]"),
];

const getTop = (element: HTMLElement) => element.getBoundingClientRect().top;
