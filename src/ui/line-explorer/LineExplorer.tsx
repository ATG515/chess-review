import { useId } from "react";
import type { EngineScore, Side } from "@/core";
import { formatScore } from "../eval-bar/EvalBar";
import { Icon } from "../icon/Icon";
import { IconButton } from "../icon-button/IconButton";
import { cx } from "../lib/cx";
import { type LineBoard, useLinePreview } from "../line-preview/LinePreview";

export interface LineExplorerProps {
  /** "Best line", or "Third line, you played this". */
  rank: string;
  /** Missing while the engine is still looking. */
  score?: EngineScore;
  /** Your chance of winning, 0 to 100. */
  winChance?: number;
  /** The moves in standard notation. */
  moves: string[];
  /** The board after each move, for the small one that opens on hover. */
  boards?: LineBoard[];
  orientation?: Side;
  /** The number of the first move, and who plays it. */
  startsAt: { number: number; black: boolean };
  open: boolean;
  onToggle: () => void;
  /** The plan in plain words. Closed, it is cut to two lines. */
  idea?: string;
  /** The move on the board, from 0. */
  step?: number;
  /** What that move does. */
  stepNote?: string;
  /** Also called for a move that is pressed while the card is closed. */
  onStep?: (step: number) => void;
  playing?: boolean;
  /** Leave it out for moves that are only stepped through. */
  onPlay?: () => void;
}

/** "19. Nd2", or "19… Qxa1+" for Black. */
function numberMoves(
  moves: string[],
  { number, black }: LineExplorerProps["startsAt"]
): string[] {
  return moves.map((san, i) => {
    const ply = i + (black ? 1 : 0);
    return `${number + Math.floor(ply / 2)}${ply % 2 === 0 ? "." : "…"} ${san}`;
  });
}

export function LineExplorer({
  rank,
  score,
  winChance,
  moves,
  boards,
  orientation,
  startsAt,
  open,
  onToggle,
  idea,
  step = 0,
  stepNote,
  onStep,
  playing = false,
  onPlay,
}: LineExplorerProps) {
  const body = useId();
  const numbered = numberMoves(moves, startsAt);
  const { hover, preview } = useLinePreview({
    boards,
    moves: numbered,
    orientation,
  });
  return (
    <div
      className={cx(
        "relative rounded-md transition-colors motion-fast",
        open
          ? "border-2 border-strong bg-surface p-12 shadow-elevation-2"
          : "bg-inset px-12 py-12 wash"
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={body}
        onClick={onToggle}
        className={cx(
          "flex w-full cursor-pointer items-center gap-8 rounded-sm text-left focus-ring",
          // The whole closed card opens it.
          !open && "cover-parent"
        )}
      >
        <span className="flex-1 type-caption text-secondary">{rank}</span>
        {score && (
          <span className="rounded-xs bg-inset-strong px-6 py-2 type-mono-notation-s text-secondary">
            {formatScore(score)}
          </span>
        )}
        {winChance !== undefined && (
          <span
            className={cx(
              "type-title-m",
              winChance >= 50 ? "text-status-success" : "text-status-danger"
            )}
          >
            <span className="sr-only">Chance of winning </span>
            {Math.round(winChance)}%
          </span>
        )}
        <span
          className={cx(
            "transition-transform motion-fast",
            open && "rotate-180"
          )}
        >
          <Icon name="chevron-down" size={16} />
        </span>
      </button>
      <div id={body}>
        {open ? (
          <div className="flex flex-col gap-12 pt-12 appear">
            {idea && (
              <div className="flex flex-col gap-4">
                <span className="type-label-s text-accent">The idea</span>
                <p className="type-body-m text-primary">{idea}</p>
              </div>
            )}
            <ol data-line className="flex flex-wrap gap-4">
              {moves.map((san, i) => (
                <li key={i}>
                  <button
                    type="button"
                    aria-current={i === step ? "step" : undefined}
                    onClick={() => onStep?.(i)}
                    {...hover(i)}
                    className={cx(
                      "flex h-28 cursor-pointer items-center rounded-md px-8 type-mono-notation-s focus-ring transition-colors motion-fast",
                      i === step
                        ? "bg-ink text-on-ink"
                        : "bg-inset text-secondary wash"
                    )}
                  >
                    {san}
                  </button>
                </li>
              ))}
            </ol>
            {stepNote && (
              <p
                key={step}
                aria-live="polite"
                className="type-body-s text-secondary appear"
              >
                {stepNote}
              </p>
            )}
            <div className="flex items-center gap-4">
              <IconButton
                size="small"
                icon="chevron-left"
                label="Previous move in this line"
                disabled={step === 0}
                onClick={() => onStep?.(step - 1)}
              />
              {onPlay && (
                <IconButton
                  size="small"
                  variant="ink"
                  icon={playing ? "pause" : "play"}
                  label={playing ? "Pause" : "Play this line"}
                  onClick={onPlay}
                />
              )}
              <IconButton
                size="small"
                icon="chevron-right"
                label="Next move in this line"
                disabled={step === moves.length - 1}
                onClick={() => onStep?.(step + 1)}
              />
              <span className="ml-auto type-caption text-tertiary">
                Move {step + 1} of {moves.length}
              </span>
            </div>
          </div>
        ) : (
          <>
            <p data-line className="pt-4 type-mono-notation text-primary">
              {moves.map((san, i) => (
                // A shortcut for the mouse. With the keyboard, open the card.
                <button
                  key={i}
                  type="button"
                  tabIndex={-1}
                  onClick={() => onStep?.(i)}
                  {...hover(i)}
                  className="relative cursor-pointer rounded-xs pr-8 wash"
                >
                  {/* Black's moves only need a number at the start. */}
                  {i === 0 || !numbered[i].includes("…") ? numbered[i] : san}
                </button>
              ))}
            </p>
            {idea && (
              <p className="line-clamp-2 pt-4 type-body-s text-secondary">
                {idea}
              </p>
            )}
          </>
        )}
      </div>
      {preview}
    </div>
  );
}
