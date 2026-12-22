import { memo, useCallback, useEffect, useRef } from "react";
import type { MoveQuality } from "@/core";
import {
  ClassificationBadge,
  qualityName,
} from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";

export interface MovesGridProps {
  /** Name above each side's column. */
  white: string;
  black: string;
  moves: {
    san: string;
    /** Marks only what is worth a look. Leave it out for ordinary moves. */
    quality?: MoveQuality;
  }[];
  /** 1 is White's first move, 0 is the start. */
  ply: number;
  onSelect: (ply: number) => void;
}

/** Fills the height it is given and scrolls inside it. */
export function MovesGrid({
  white,
  black,
  moves,
  ply,
  onSelect,
}: MovesGridProps) {
  const list = useRef<HTMLOListElement>(null);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  });
  const onPress = useCallback((next: number) => select.current(next), []);

  // Keeps the current move in view without moving the page.
  useEffect(() => {
    const element = list.current;
    const row = element?.children[Math.max(Math.ceil(ply / 2) - 1, 0)] as
      HTMLElement | undefined;
    if (!element || !row) return;
    const above = row.offsetTop < element.scrollTop + row.offsetHeight;
    const below =
      row.offsetTop + row.offsetHeight * 2 >
      element.scrollTop + element.clientHeight;
    if (!above && !below) return;
    element.scrollTo({
      top: row.offsetTop - (element.clientHeight - row.offsetHeight) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [ply]);

  const rows = Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => i);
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
          <li key={i} className="flex h-36 border-b border-subtle">
            <span className="flex w-28 shrink-0 items-center justify-center type-mono-notation-s text-tertiary">
              {i + 1}
            </span>
            {[i * 2, i * 2 + 1].map((index) => (
              <span
                key={index}
                className="flex min-w-0 flex-1 border-l border-subtle"
              >
                {moves[index] && (
                  <GridMove
                    {...moves[index]}
                    ply={index + 1}
                    current={index + 1 === ply}
                    onPress={onPress}
                  />
                )}
              </span>
            ))}
          </li>
        ))}
      </ol>
    </section>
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
