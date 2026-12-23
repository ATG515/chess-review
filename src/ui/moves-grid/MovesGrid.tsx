import { memo, useCallback, useEffect, useRef } from "react";
import type { MoveQuality } from "@/core";
import {
  ClassificationBadge,
  qualityName,
} from "../classification-badge/ClassificationBadge";
import { IconButton } from "../icon-button/IconButton";
import { cx } from "../lib/cx";

interface MoveOnGrid {
  san: string;
  /** Marks only what is worth a look. Leave it out for ordinary moves. */
  quality?: MoveQuality;
}

/** Moves that left the game, shown under the move they were played instead of. */
export interface GridSideLine {
  /** How many of the game's moves come before it. */
  base: number;
  moves: MoveOnGrid[];
  /** The move on the board, from 1, while the board is in this line. */
  step?: number;
}

export interface MovesGridProps {
  /** Name above each side's column. */
  white: string;
  black: string;
  moves: MoveOnGrid[];
  /** 1 is the first move, 0 is the start. */
  ply: number;
  /** The number of the first move, and who plays it. Left out: 1, White. */
  startsAt?: { number: number; black: boolean };
  onSelect: (ply: number) => void;
  sideLines?: GridSideLine[];
  onSelectSide?: (line: number, step: number) => void;
  onRemoveSide?: (line: number) => void;
}

const NONE: GridSideLine[] = [];
const NORMAL_START = { number: 1, black: false };

/** Fills the height it is given and scrolls inside it. */
export function MovesGrid({
  white,
  black,
  moves,
  ply,
  onSelect,
  sideLines = NONE,
  startsAt = NORMAL_START,
  onSelectSide,
  onRemoveSide,
}: MovesGridProps) {
  const list = useRef<HTMLOListElement>(null);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  });
  const onPress = useCallback((next: number) => select.current(next), []);

  const side = sideLines.findIndex(({ step }) => step !== undefined);
  const sideStep = sideLines[side]?.step;
  const inGame = side < 0;

  // Keeps the current move in view without moving the page.
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const current = element.querySelector("[aria-current]");
    const view = element.getBoundingClientRect();
    const box = current?.getBoundingClientRect();
    const top = box ? box.top - view.top : -element.scrollTop;
    const height = box?.height ?? 0;
    if (top >= height && top + height * 2 <= view.height) return;
    element.scrollTo({
      top: element.scrollTop + top - (view.height - height) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [ply, side, sideStep]);

  // When Black starts, White's first place stays empty.
  const skipped = startsAt.black ? 1 : 0;
  const rows = Array.from(
    { length: Math.ceil((moves.length + skipped) / 2) },
    (_, i) => i
  );
  // A line from the last position has no row of its own.
  const rowOf = (base: number) =>
    Math.min((base + skipped) >> 1, rows.length - 1);
  return (
    <section
      aria-label="All moves"
      className="flex h-full min-h-0 flex-col pb-20"
    >
      <h2 className="px-16 pt-12 type-title-m text-primary">All moves</h2>
      <div
        aria-hidden
        className="flex border-b border-subtle px-8 pt-8 pb-8 type-caption text-tertiary"
      >
        <span className="w-28" />
        <span className="min-w-0 flex-1 truncate px-12">{white}</span>
        <span className="min-w-0 flex-1 truncate px-12">{black}</span>
      </div>
      <ol
        ref={list}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 scroll-quiet"
      >
        {rows.map((i) => (
          <li key={i}>
            <div className="flex h-36 border-b border-subtle">
              <span className="flex w-28 shrink-0 items-center justify-center type-mono-notation-s text-tertiary">
                {startsAt.number + i}
              </span>
              {[i * 2 - skipped, i * 2 + 1 - skipped].map((index) => (
                <span
                  key={index}
                  className="flex min-w-0 flex-1 border-l border-subtle"
                >
                  {moves[index] && (
                    <GridMove
                      {...moves[index]}
                      ply={index + 1}
                      current={inGame && index + 1 === ply}
                      onPress={onPress}
                    />
                  )}
                </span>
              ))}
            </div>
            {sideLines.map((line, index) =>
              rowOf(line.base) === i ? (
                <SideLine
                  key={index}
                  {...line}
                  startsAt={startsAt}
                  onPress={(step) => onSelectSide?.(index, step)}
                  onRemove={() => onRemoveSide?.(index)}
                />
              ) : null
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function SideLine({
  startsAt,
  base,
  moves,
  step,
  onPress,
  onRemove,
}: GridSideLine & {
  startsAt: { number: number; black: boolean };
  onPress: (step: number) => void;
  onRemove: () => void;
}) {
  return (
    <div
      role="group"
      aria-label="Your own line"
      className="flex items-start border-b border-subtle bg-inset appear"
    >
      <ol className="flex min-w-0 flex-1 flex-wrap gap-x-2 gap-y-4 py-6 pl-28">
        {moves.map(({ san, quality }, i) => {
          const ply = base + i + (startsAt.black ? 1 : 0);
          const black = ply % 2 === 1;
          const current = i + 1 === step;
          const number = `${startsAt.number + (ply >> 1)}${black ? "…" : "."} `;
          const label = !black || i === 0 ? number + san : san;
          return (
            <li key={i}>
              <button
                type="button"
                aria-current={current ? "step" : undefined}
                aria-label={quality && `${label}, ${qualityName(quality)}`}
                onClick={() => onPress(i + 1)}
                className={cx(
                  "flex h-24 cursor-pointer items-center gap-4 rounded-xs px-6 type-mono-notation-s focus-ring-inset transition-colors motion-fast",
                  current ? "bg-ink text-on-ink" : "text-secondary wash"
                )}
              >
                {label}
                {quality && <ClassificationBadge quality={quality} />}
              </button>
            </li>
          );
        })}
      </ol>
      <IconButton
        size="small"
        icon="close"
        label="Remove this line"
        onClick={onRemove}
      />
    </div>
  );
}

/** Only the two moves that change are drawn again when stepping. */
const GridMove = memo(function GridMove({
  san,
  quality,
  ply,
  current,
  onPress,
}: {
  san: string;
  quality?: MoveQuality;
  ply: number;
  current: boolean;
  onPress: (ply: number) => void;
}) {
  return (
    <button
      type="button"
      aria-current={current ? "step" : undefined}
      aria-label={quality ? `${san}, ${qualityName(quality)}` : san}
      onClick={() => onPress(ply)}
      className={cx(
        "flex w-full cursor-pointer items-center justify-between gap-6 px-8 type-mono-notation-s focus-ring-inset transition-colors motion-fast",
        current ? "bg-ink text-on-ink" : "text-primary wash"
      )}
    >
      {san}
      {quality && <ClassificationBadge quality={quality} />}
    </button>
  );
});
