import { useEffect, useRef } from "react";
import { IconButton } from "../icon-button/IconButton";
import { cx } from "../lib/cx";

export interface MoveStripProps {
  moves: string[];
  ply: number;
  /** The number of the first move, and who plays it. Left out: 1, White. */
  startsAt?: { number: number; black: boolean };
  onSelect: (ply: number) => void;
}

/** The moves in one row under the board, for phones. */
export function MoveStrip({
  moves,
  ply,
  startsAt = { number: 1, black: false },
  onSelect,
}: MoveStripProps) {
  const skipped = startsAt.black ? 1 : 0;
  const row = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const element = row.current;
    const current = element?.children[Math.max(ply - 1, 0)] as
      HTMLElement | undefined;
    if (!element || !current) return;
    element.scrollTo({
      left:
        current.offsetLeft - (element.clientWidth - current.offsetWidth) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [ply]);

  return (
    <div
      role="group"
      aria-label="Moves"
      className="flex h-52 items-center gap-2 rounded-lg bg-surface px-6"
    >
      <IconButton
        icon="chevron-left"
        label="Previous move"
        disabled={ply === 0}
        onClick={() => onSelect(ply - 1)}
      />
      <ol
        ref={row}
        className="relative scroll-row flex min-w-0 flex-1 gap-4 pr-16 fade-edges"
      >
        {moves.map((san, i) => (
          <li key={i} className="shrink-0">
            <button
              type="button"
              aria-current={i + 1 === ply ? "step" : undefined}
              onClick={() => onSelect(i + 1)}
              className={cx(
                "relative hit-area flex h-28 cursor-pointer items-center rounded-md px-8 type-mono-notation-s focus-ring-inset transition-colors motion-fast",
                i + 1 === ply ? "bg-ink text-on-ink" : "text-secondary wash"
              )}
            >
              {(i + skipped) % 2 === 0
                ? `${startsAt.number + (i + skipped) / 2}. `
                : i === 0 && `${startsAt.number}… `}
              {san}
            </button>
          </li>
        ))}
      </ol>
      <IconButton
        icon="chevron-right"
        label="Next move"
        disabled={ply === moves.length}
        onClick={() => onSelect(ply + 1)}
      />
    </div>
  );
}
