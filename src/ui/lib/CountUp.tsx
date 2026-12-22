import { useLayoutEffect, useRef } from "react";
import { motionTime } from "./motionTime";

/**
 * A big number that counts up once, the first time it is seen. It takes the
 * room of the final number from the start, so nothing around it moves.
 */
export function CountUp({ value }: { value: number }) {
  const running = useRef<HTMLSpanElement>(null);
  const hasCounted = useRef(false);

  useLayoutEffect(() => {
    const element = running.current;
    if (!element) return;
    const duration = motionTime("count");
    if (hasCounted.current || !duration || !value) {
      element.textContent = String(value);
      return;
    }

    element.textContent = "0";
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      hasCounted.current = true;
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(Math.max((now - start) / duration, 0), 1);
        const eased = 1 - (1 - progress) ** 3;
        element.textContent = String(Math.round(value * eased));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <span className="relative">
      <span className="opacity-0">{value}</span>
      <span ref={running} aria-hidden className="absolute inset-0" />
    </span>
  );
}
