import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
} from "react";
import type { Side } from "@/core";
import { type Square, toXY } from "./position";

/** A press that moves less than this is a click. */
const STILL = 4;

/**
 * Dragging moves the piece's element directly, without drawing the board again
 * for each pixel. Letting go puts its own place back, and the transition takes
 * it there from wherever the finger left it.
 */
export function useDrag({
  root,
  dropSquare,
  orientation,
  squareAt,
  onDrop,
  onClick,
}: {
  root: RefObject<HTMLDivElement | null>;
  /** The outline around the square under the piece. */
  dropSquare: RefObject<HTMLSpanElement | null>;
  orientation: Side;
  squareAt: (x: number, y: number) => Square | undefined;
  onDrop: (from: Square, to: Square) => void;
  /** Let go without dragging. */
  onClick: (square: Square) => void;
}) {
  const latest = useRef({ onDrop, onClick, orientation });
  const stop = useRef<() => void>(undefined);
  useEffect(() => {
    latest.current = { onDrop, onClick, orientation };
  });
  useEffect(() => () => stop.current?.(), []);

  return (event: ReactPointerEvent, from: Square, canDrag: boolean) => {
    const board = root.current;
    if (!board) return;
    stop.current?.();
    const box = board.getBoundingClientRect();
    const size = box.width / 8;
    const piece = canDrag
      ? board.querySelector<HTMLElement>(`[data-piece="${from}"]`)
      : null;
    const resting = piece?.style.transform ?? "";
    let dragging = false;

    const outline = (square: Square | undefined) => {
      const element = dropSquare.current;
      if (!element) return;
      element.style.opacity = square ? "1" : "0";
      if (!square) return;
      const [x, y] = toXY(square, latest.current.orientation);
      element.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId || !piece) return;
      // The right button lets go of the piece.
      if (e.buttons & 2) return finish();
      const { clientX: x, clientY: y } = e;
      if (!dragging) {
        if (Math.hypot(x - event.clientX, y - event.clientY) < STILL) return;
        dragging = true;
        piece.dataset.dragging = "";
      }
      piece.style.transform = `translate(${x - box.left - size / 2}px, ${
        y - box.top - size / 2
      }px) scale(1.1)`;
      outline(squareAt(x, y));
    };
    const finish = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", finish);
      if (piece && dragging) {
        delete piece.dataset.dragging;
        piece.style.transform = resting;
        outline(undefined);
      }
      stop.current = undefined;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return;
      const to = squareAt(e.clientX, e.clientY);
      const wasDragging = dragging;
      finish();
      if (to === from && !wasDragging) latest.current.onClick(from);
      else if (wasDragging && to && to !== from)
        latest.current.onDrop(from, to);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", finish);
    stop.current = finish;
  };
}
