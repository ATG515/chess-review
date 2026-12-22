import { useLayoutEffect, useRef } from "react";

/**
 * Moves one raised surface to whichever child has `data-selected`, so the
 * selection slides instead of jumping. Put `indicator` on the surface.
 */
export function useSlidingIndicator<T extends HTMLElement>(value: unknown) {
  const track = useRef<T>(null);
  const indicator = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const trackElement = track.current;
    const surface = indicator.current;
    if (!trackElement || !surface) return;

    const place = () => {
      const selected =
        trackElement.querySelector<HTMLElement>("[data-selected]");
      surface.hidden = !selected;
      if (!selected) return;
      surface.style.width = `${selected.offsetWidth}px`;
      surface.style.height = `${selected.offsetHeight}px`;
      surface.style.transform = `translate(${selected.offsetLeft}px, ${selected.offsetTop}px)`;
    };
    place();

    // Turned on after the first placement, so it doesn't fly in on load.
    const frame = requestAnimationFrame(() => {
      surface.dataset.ready = "";
    });
    const observer = new ResizeObserver(place);
    observer.observe(trackElement);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [value]);

  return { track, indicator };
}
