import type { Side } from "@/core";
import { type Square, toXY } from "./position";
import type { MarkColor } from "./useMarks";

export type ArrowKind = "best" | "alternative" | "threat";

const COLOR: Record<ArrowKind | MarkColor, string> = {
  best: "text-board-arrow-best",
  alternative: "text-board-arrow-alt",
  threat: "text-board-arrow-threat",
  amber: "text-board-mark-amber",
  green: "text-board-mark-green",
  coral: "text-board-mark-coral",
  blue: "text-board-mark-blue",
};

/** Measured in squares: the board is 8 wide. */
const HEAD = 0.36;
const WIDTH = 0.16;

/** One shape for shaft and head, so the see-through colour is even. */
function outline(from: Square, to: Square, orientation: Side) {
  const [x1, y1] = toXY(from, orientation).map((v) => v + 0.5);
  const [x2, y2] = toXY(to, orientation).map((v) => v + 0.5);
  const [dx, dy] = [x2 - x1, y2 - y1];
  const half = WIDTH / 2;
  const head = HEAD * 0.6;

  // A knight's arrow goes round the corner, the way the knight does.
  if (Math.abs(dx * dy) === 2) {
    const tall = Math.abs(dy) === 2;
    // Along the long side first, then across to the square.
    const at = (along: number, across: number) =>
      tall
        ? `${x1 + dx * across},${y1 + Math.sign(dy) * along}`
        : `${x1 + Math.sign(dx) * along},${y1 + dy * across}`;
    const neck = 1 - HEAD;
    return [
      at(0, -half),
      at(2 + half, -half),
      at(2 + half, neck),
      at(2 + head, neck),
      at(2, 1),
      at(2 - head, neck),
      at(2 - half, neck),
      at(2 - half, half),
      at(0, half),
    ].join(" ");
  }

  const length = Math.hypot(dx, dy);
  const [ux, uy] = [dx / length, dy / length];
  const at = (along: number, across: number) =>
    `${(x1 + ux * along - uy * across).toFixed(3)},${(y1 + uy * along + ux * across).toFixed(3)}`;
  const neck = length - HEAD;
  return [
    at(0, half),
    at(neck, half),
    at(neck, head),
    at(length, 0),
    at(neck, -head),
    at(neck, -half),
    at(0, -half),
  ].join(" ");
}

export function BoardArrows({
  arrows,
  orientation,
}: {
  arrows: { from: Square; to: Square; kind: ArrowKind | MarkColor }[];
  orientation: Side;
}) {
  if (!arrows.length) return null;
  return (
    <svg
      aria-hidden
      viewBox="0 0 8 8"
      className="pointer-events-none absolute inset-0 size-full"
    >
      {arrows.map(({ from, to, kind }) => (
        <polygon
          key={`${from}${to}${kind}`}
          points={outline(from, to, orientation)}
          fill="currentColor"
          className={`appear ${COLOR[kind]}`}
        />
      ))}
    </svg>
  );
}
