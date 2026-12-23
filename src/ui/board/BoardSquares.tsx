import { type KeyboardEvent, useState } from "react";
import type { Side } from "@/core";
import { cx } from "../lib/cx";
import type { AttackedKing } from "./attackedKing";
import { type BoardPiece, fromXY, type Square, toXY } from "./position";

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];
const STEP: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * The board as a keyboard and a screen reader see it. Arrow keys walk the
 * squares, Enter or Space picks up a piece and puts it down.
 */
export function BoardSquares({
  label,
  orientation,
  pieces,
  selected,
  targets,
  movable,
  attacked,
  onPress,
}: {
  label: string;
  orientation: Side;
  pieces: BoardPiece[];
  selected?: Square;
  targets: readonly Square[];
  movable: Side;
  attacked?: AttackedKing;
  onPress: (square: Square) => void;
}) {
  const [current, setCurrent] = useState<Square>(
    orientation === "white" ? "e2" : "e7"
  );
  const bySquare = new Map(pieces.map((piece) => [piece.square, piece]));

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = STEP[event.key];
    if (step) {
      const [x, y] = toXY(current, orientation);
      const next = fromXY(x + step[0], y + step[1], orientation);
      event.preventDefault();
      // The page uses the arrow keys to step through a game.
      event.stopPropagation();
      if (!next) return;
      setCurrent(next);
      event.currentTarget
        .querySelector<HTMLElement>(`[data-square="${next}"]`)
        ?.focus();
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onPress(current);
    }
  };

  return (
    <div
      role="grid"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="absolute inset-0 grid grid-rows-8"
    >
      {ROWS.map((y) => (
        <div key={y} role="row" className="grid grid-cols-8">
          {ROWS.map((x) => {
            const square = fromXY(x, y, orientation)!;
            const piece = bySquare.get(square);
            const canMoveHere = targets.includes(square);
            return (
              <div
                key={square}
                role="gridcell"
                data-square={square}
                tabIndex={square === current ? 0 : -1}
                aria-selected={square === selected}
                aria-label={[
                  square,
                  piece && `${piece.color} ${piece.type}`,
                  square === attacked?.square && `in ${attacked.by}`,
                  canMoveHere && "can move here",
                ]
                  .filter(Boolean)
                  .join(", ")}
                // The board handles the pointer. This is a screen reader's press.
                onClick={({ detail }) => detail === 0 && onPress(square)}
                onFocus={() => setCurrent(square)}
                className={cx(
                  "focus-ring-inset",
                  canMoveHere
                    ? "cursor-pointer"
                    : piece?.color === movable && "cursor-grab"
                )}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
