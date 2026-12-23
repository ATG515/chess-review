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
 * Arrows and marked squares, drawn with the right mouse button. They belong to
 * the position they were drawn on.
 */
export function useMarks(
  fen: string,
  squareAt: (x: number, y: number) => Square | undefined
) {
  const [drawn, setDrawn] = useState<{ fen: string; marks: Mark[] }>({
    fen,
    marks: [],
  });
  const [drawing, setDrawing] = useState<Mark>();
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  const marks = drawn.fen === fen ? drawn.marks : [];

  const clear = () => {
    if (marks.length) setDrawn({ fen, marks: [] });
  };

  const start = (event: ReactPointerEvent) => {
    const from = squareAt(event.clientX, event.clientY);
    if (!from) return;
    stop.current?.();
    // Ctrl with the main button is how a Mac without a second button does it.
    const color = event.button === 2 ? colorFor(event) : "amber";
    let to: Square | undefined = from;
    setDrawing({ from, to, color });

    const move = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return;
      const next = squareAt(e.clientX, e.clientY);
      if (next === to) return;
      to = next;
      setDrawing(next && { from, to: next, color });
    };
    const finish = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", finish);
      stop.current = undefined;
      setDrawing(undefined);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return;
      finish();
      if (!to) return;
      const mark = { from, to, color };
      setDrawn((now) => ({
        fen,
        marks: toggleMark(now.fen === fen ? now.marks : [], mark),
      }));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", finish);
    stop.current = finish;
  };

  const shown = drawing
    ? [
        ...marks.filter(
          ({ from, to }) => from !== drawing.from || to !== drawing.to
        ),
        drawing,
      ]
    : marks;
  return { marks: shown, start, clear };
}
