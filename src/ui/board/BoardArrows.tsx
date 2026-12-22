import type { Side } from "@/core";
import { type Square, toXY } from "./position";

export type ArrowKind = "best" | "alternative" | "threat";

const COLOR: Record<ArrowKind, string> = {
  best: "text-board-arrow-best",
  alternative: "text-board-arrow-alt",
  threat: "text-board-arrow-threat",
};

/** Measured in squares: the board is 8 wide. */
const HEAD = 0.36;
const WIDTH = 0.16;

/** One shape for shaft and head, so the see-through colour is even. */
function outline(from: Square, to: Square, orientation: Side) {
  const [x1, y1] = toXY(from, orientation).map((v) => v + 0.5);
  const [x2, y2] = toXY(to, orientation).map((v) => v + 0.5);
  const length = Math.hypot(x2 - x1, y2 - y1);
  const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
  const at = (along: number, across: number) =>
    `${(x1 + ux * along - uy * across).toFixed(3)},${(y1 + uy * along + ux * across).toFixed(3)}`;
  const neck = length - HEAD;
  return [
    at(0, WIDTH / 2),
    at(neck, WIDTH / 2),
    at(neck, HEAD * 0.6),
    at(length, 0),
    at(neck, -HEAD * 0.6),
    at(neck, -WIDTH / 2),
    at(0, -WIDTH / 2),
  ].join(" ");
}

export function BoardArrows({
  arrows,
  orientation,
}: {
  arrows: { from: Square; to: Square; kind: ArrowKind }[];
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
