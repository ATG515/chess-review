import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Square } from "./position";

export type MarkColor = "amber" | "green" | "coral" | "blue";

/** An arrow the player drew, or a marked square when both ends are the same. */
export interface Mark {
  from: Square;
  to: Square;
  color: MarkColor;
}

/** Drawing the same thing again takes it away. Another colour replaces it. */
export function toggleMark(marks: Mark[], mark: Mark): Mark[] {
  const isSame = ({ from, to }: Mark) => from === mark.from && to === mark.to;
  const old = marks.find(isSame);
  const others = marks.filter((other) => !isSame(other));
  return old?.color === mark.color ? others : [...others, mark];
}

type Keys = Pick<ReactPointerEvent, "shiftKey" | "ctrlKey" | "altKey">;

const colorFor = ({ shiftKey, ctrlKey, altKey }: Keys): MarkColor =>
  shiftKey ? "green" : ctrlKey ? "coral" : altKey ? "blue" : "amber";

/**
 * Arrows and marked squares, drawn with the right mouse button. Nothing shows
 * until the button is released. A new position clears them for good.
 */
export function useMarks(
  position: string,
  squareAt: (x: number, y: number) => Square | undefined
) {
  const [drawn, setDrawn] = useState<{ position: string; marks: Mark[] }>({
    position,
    marks: [],
  });
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  if (drawn.position !== position) setDrawn({ position, marks: [] });
  const marks = drawn.position === position ? drawn.marks : [];

  const clear = () => {
    if (marks.length) setDrawn({ position, marks: [] });
  };

  const start = (event: ReactPointerEvent) => {
    const from = squareAt(event.clientX, event.clientY);
    if (!from) return;
    stop.current?.();
    // Ctrl with the main button is how a Mac without a second button does it.
    const color = event.button === 2 ? colorFor(event) : "amber";

    const finish = () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", finish);
      stop.current = undefined;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return;
      finish();
      const to = squareAt(e.clientX, e.clientY);
      if (!to) return;
      const mark = { from, to, color };
      setDrawn((now) => ({
        position,
        marks: toggleMark(now.position === position ? now.marks : [], mark),
      }));
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", finish);
    stop.current = finish;
  };

  return { marks, start, clear };
}
