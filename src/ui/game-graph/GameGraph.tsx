import {
  type KeyboardEvent,
  memo,
  type PointerEvent,
  useMemo,
  useRef,
} from "react";
import type { MoveQuality } from "@/core";
import { ClassificationBadge } from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";
import { smoothArea } from "./smoothArea";

export interface GameGraphProps {
  /** White's chance of winning at the start and after each move, 0 to 100. */
  chances: number[];
  ply: number;
  onSelect: (ply: number) => void;
  /** The number of the first move, and who plays it. Left out: 1, White. */
  startsAt?: { number: number; black: boolean };
  /** The moves that mattered most. */
  moments?: { ply: number; quality: MoveQuality }[];
  /** Read aloud for the current move: "19. Qg3, blunder". */
  valueText?: string;
}

/** Keeps the line and the marks off the very edge. */
const inside = (chance: number) => 6 + (100 - chance) * 0.88;

export function GameGraph({
  chances,
  ply,
  onSelect,
  startsAt = { number: 1, black: false },
  moments = [],
  valueText,
}: GameGraphProps) {
  const plot = useRef<HTMLDivElement>(null);
  const last = Math.max(chances.length - 1, 1);
  const at = (value: number) => `${(value / last) * 100}%`;

  const jumpTo = (event: PointerEvent) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box) return;
    const share = (event.clientX - box.left) / box.width;
    const next = Math.round(Math.min(Math.max(share, 0), 1) * last);
    if (next !== ply) onSelect(next);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const next = {
      ArrowLeft: ply - 1,
      ArrowDown: ply - 1,
      ArrowRight: ply + 1,
      ArrowUp: ply + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    if (next >= 0 && next <= last) onSelect(next);
  };

  const current = moments.find((moment) => moment.ply === ply);
  // Whole moves to name under the graph, about every fifth.
  const step = last > 160 ? 20 : last > 80 ? 10 : 5;
  const { number, black } = startsAt;
  const plyOf = (move: number) => (move - number) * 2 + (black ? 0 : 1);
  const lastMove = number + Math.floor((last + (black ? 1 : 0)) / 2) - 1;
  const labels = Array.from(
    { length: Math.floor(lastMove / step) },
    (_, i) => (i + 1) * step
  ).filter((move) => move > number);

  return (
    <div>
      <div
        ref={plot}
        role="slider"
        tabIndex={0}
        aria-label="Move"
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={ply}
        aria-valuetext={valueText}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          jumpTo(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            jumpTo(event);
          }
        }}
        className="relative h-104 cursor-pointer touch-pan-y rounded-md focus-ring select-none"
      >
        <Plot chances={chances} />
        {moments.map((moment) => (
          <span
            key={moment.ply}
            className={cx(
              "pointer-events-none absolute -translate-1/2 transition-opacity motion-fast",
              moment.ply === ply && "opacity-0"
            )}
            style={{
              left: at(moment.ply),
              top: `${inside(chances[moment.ply])}%`,
            }}
          >
            <ClassificationBadge quality={moment.quality} />
          </span>
        ))}
        {/* These boxes start left of the graph and above it, and carry the mark
            on their far edges, so sliding them never widens the page. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-full w-full slide-mark"
          style={{ transform: `translateX(${at(ply)})` }}
        >
          <span className="absolute -inset-y-4 right-0 w-4 translate-x-1/2 rounded-xs border border-strong bg-signal" />
          <span
            className="absolute inset-x-0 bottom-full h-full slide-mark"
            style={{ transform: `translateY(${inside(chances[ply] ?? 50)}%)` }}
          >
            <span className="absolute right-0 bottom-0 translate-1/2">
              {current ? (
                <ClassificationBadge quality={current.quality} size="medium" />
              ) : (
                <span className="block size-8 rounded-round border border-strong bg-signal" />
              )}
            </span>
          </span>
        </span>
      </div>
      <div
        aria-hidden
        className="relative mt-4 h-16 type-caption text-tertiary"
      >
        <span className="absolute left-0">Move {number}</span>
        {labels.map((move) => (
          <span
            key={move}
            className="absolute -translate-x-1/2"
            style={{ left: at(plyOf(move)) }}
          >
            {move}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The drawing itself never changes while stepping, so it isn't drawn again. */
const Plot = memo(function Plot({ chances }: { chances: number[] }) {
  const area = useMemo(() => smoothArea(chances.map(inside)), [chances]);
  return (
    <span
      aria-hidden
      className="absolute inset-0 overflow-hidden rounded-md border border-default bg-eval-black type-label-xs"
    >
      <svg
        viewBox={`0 0 ${Math.max(chances.length - 1, 1)} 100`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full text-eval-white"
      >
        <path d={area} fill="currentColor" />
      </svg>
      <span className="absolute inset-x-0 top-1/2 h-1 bg-graph-midline" />
      <span className="absolute top-8 left-12 text-eval-text-on-black">
        Black winning
      </span>
      <span className="absolute bottom-8 left-12 text-eval-text-on-white">
        White winning
      </span>
    </span>
  );
});
