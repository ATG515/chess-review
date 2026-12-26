import type { Side } from "@/core";
import type { Square } from "../board/position";
import { Button } from "../button/Button";
import { IconButton } from "../icon-button/IconButton";
import { CardFrame } from "../lib/CardFrame";
import { PlayedAndBetter } from "../lib/PlayedAndBetter";
import { InsightBoard } from "./InsightBoard";

export interface InsightExample {
  /** The board before the move, seen from the player's side. */
  fen: string;
  side: Side;
  /** Marked on the board. Missing when none is known. */
  better?: { move: string; from: Square; to: Square };
  played: string;
  opponent: string;
  moveNumber: number;
  href: string;
}

export interface InsightCardProps {
  /** "20", with "of 54 chances missed" beside it. */
  count: number;
  countLabel: string;
  /** The habit, in one short sentence that fits on a line. */
  title: string;
  /** One case at a time, from the player's own games. */
  example?: InsightExample;
  /** Which of the picked cases it is, counted from 1. */
  number: number;
  of: number;
  onPrevious: () => void;
  onNext: () => void;
  /** Where the whole card leads: "See all 20 missed chances". */
  all: { label: string; href: string };
}

/** One habit that costs the player games, with a few cases of it. The whole card opens the full list. */
export function InsightCard({
  count,
  countLabel,
  title,
  example,
  number,
  of,
  onPrevious,
  onNext,
  all,
}: InsightCardProps) {
  return (
    <CardFrame
      title={title}
      href={all.href}
      hrefNote={all.label}
      count={count}
      caption={countLabel}
      grows="top"
    >
      {example && (
        <div className="flex flex-col gap-16">
          <div className="flex gap-16">
            <div className="w-128 shrink-0">
              <InsightBoard {...example} />
            </div>
            <div aria-live="polite" className="min-w-0 flex-1">
              <div
                // Another case fades in instead of switching.
                key={example.href}
                className="flex h-full flex-col justify-between gap-8 transition-opacity motion-panel starting:opacity-0"
              >
                <PlayedAndBetter
                  played={example.played}
                  better={example.better?.move}
                />
                {/* A long name is cut, never the move number. */}
                <p className="flex type-caption text-secondary">
                  <span className="sr-only">Against </span>
                  <span className="truncate">{example.opponent}</span>
                  <span className="shrink-0">, move {example.moveNumber}</span>
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-8">
            {/* These lie on top of the card's link. */}
            <span className="relative z-2">
              <Button label="See the move" size="small" href={example.href} />
            </span>
            {of > 1 && (
              <div className="relative z-2 flex items-center gap-8">
                <IconButton
                  icon="chevron-left"
                  label="Previous"
                  variant="secondary"
                  size="small"
                  disabled={number === 1}
                  onClick={onPrevious}
                />
                <p className="min-w-48 text-center type-caption text-secondary tabular-nums">
                  {number} of {of}
                </p>
                <IconButton
                  icon="chevron-right"
                  label="Next"
                  variant="secondary"
                  size="small"
                  disabled={number === of}
                  onClick={onNext}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </CardFrame>
  );
}
