import { type PointerEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Side } from "@/core";
import { Board, type Square } from "../board/Board";

/** The board after one move of a line. */
export interface LineBoard {
  fen: string;
  from: Square;
  to: Square;
}

export interface LinePreviewProps extends LineBoard {
  /** The move with its number: "17. Qxf7". */
  move: string;
  orientation?: Side;
  /** Where the move that the pointer is on stands in the window. */
  anchor: { left: number; top: number; bottom: number };
}

const GAP = 8;

/**
 * A small board beside a move in a line. It stays open from one move to the
 * next, so the pieces slide and the card glides along with the pointer.
 */
export function LinePreview({
  fen,
  from,
  to,
  move,
  orientation,
  anchor,
}: LinePreviewProps) {
  const card = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number }>();
  useEffect(() => {
    const { offsetWidth: width, offsetHeight: height } = card.current!;
    setSize({ width, height });
  }, []);

  const place = size && {
    x: Math.max(
      GAP,
      Math.min(anchor.left, window.innerWidth - size.width - GAP)
    ),
    // Under the move, or above it when there is no room.
    y:
      anchor.bottom + GAP + size.height + GAP <= window.innerHeight
        ? anchor.bottom + GAP
        : Math.max(GAP, anchor.top - GAP - size.height),
  };

  return createPortal(
    <div
      ref={card}
      // The moves themselves are read out. Pressing one shows it on the board.
      aria-hidden
      data-line-preview
      className="pointer-events-none fixed top-0 left-0 z-20 w-board-preview transition-transform motion-fast"
      style={
        place
          ? { transform: `translate(${place.x}px, ${place.y}px)` }
          : { visibility: "hidden" }
      }
    >
      <div className="flex flex-col gap-8 rounded-lg border border-subtle bg-surface p-8 shadow-elevation-3 appear">
        <Board
          fen={fen}
          lastMove={{ from, to }}
          orientation={orientation}
          label={`Board after ${move}`}
          showCoordinates={false}
          silent
        />
        <span className="px-4 type-mono-notation-s text-secondary">{move}</span>
      </div>
    </div>,
    document.body
  );
}

/** Long enough to cross the space between two moves. */
const LINGER = 80;

/** Opens the small board while a mouse rests on a move. Touch has no hover. */
export function useLinePreview({
  boards,
  moves,
  orientation,
}: {
  boards: LineBoard[] | undefined;
  /** The same moves, with their numbers. */
  moves: string[];
  orientation?: Side;
}) {
  const [at, setAt] = useState<{
    step: number;
    anchor: LinePreviewProps["anchor"];
  }>();
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isOpen = at !== undefined;

  useEffect(() => () => clearTimeout(closing.current), []);
  useEffect(() => {
    if (!isOpen) return;
    const close = () => setAt(undefined);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", close, true);
    // A press can take the move away, and then the pointer never leaves it.
    window.addEventListener("pointerdown", close, true);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", close, true);
      window.removeEventListener("pointerdown", close, true);
    };
  }, [isOpen]);

  /** For the element of the move at this step, inside a `data-line`. */
  const hover = (step: number) => ({
    onPointerEnter: ({ pointerType, currentTarget }: PointerEvent) => {
      if (pointerType !== "mouse" || !boards?.[step]) return;
      clearTimeout(closing.current);
      const { left } = currentTarget.getBoundingClientRect();
      // Clear of the whole line, which can take two rows.
      const { top, bottom } = (
        currentTarget.closest("[data-line]") ?? currentTarget
      ).getBoundingClientRect();
      setAt({ step, anchor: { left, top, bottom } });
    },
    onPointerLeave: () => {
      clearTimeout(closing.current);
      closing.current = setTimeout(() => setAt(undefined), LINGER);
    },
  });

  const board = at && boards?.[at.step];
  const preview = at && board && (
    <LinePreview
      fen={board.fen}
      from={board.from}
      to={board.to}
      move={moves[at.step]}
      orientation={orientation}
      anchor={at.anchor}
    />
  );
  return { hover, preview };
}
