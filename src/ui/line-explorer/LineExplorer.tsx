import { useId } from "react";
import type { EngineScore, Side } from "@/core";
import { describeScore, formatScore } from "../eval-bar/EvalBar";
import { Icon } from "../icon/Icon";
import { IconButton } from "../icon-button/IconButton";
import { cx } from "../lib/cx";
import { type LineBoard, useLinePreview } from "../line-preview/LinePreview";
import { Tooltip } from "../tooltip/Tooltip";

export interface LineExplorerProps {
  /** From White's side, as everywhere. */
  score: EngineScore;
  /** Whether that score is good news for the player. */
  tone: "good" | "even" | "bad";
  /**
   * Set when the game went on with this line. Puts an arrow before the score,
   * with these words on hover and read aloud: "You played this next".
   */
  played?: string;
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
  onPlay?: () => void;
}

const TONE: Record<LineExplorerProps["tone"], string> = {
  good: "bg-status-success-bg text-status-success",
  even: "bg-inset-strong text-primary",
  bad: "bg-status-danger-bg text-status-danger",
};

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
  score,
  tone,
  played,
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
        "relative isolate rounded-md transition-colors motion-fast",
        open
          ? "border-2 border-strong bg-surface p-12 shadow-elevation-2"
          : "bg-inset px-12 py-12 wash"
      )}
    >
      <div className="flex items-start gap-12">
        <div className="flex shrink-0 gap-4">
          {played && (
            <Tooltip label={played}>
              <span
                role="img"
                aria-label={played}
                // Above the button that covers the card, so it does the same.
                onClick={open ? undefined : onToggle}
                className={cx(
                  "relative z-1 flex size-24 items-center justify-center rounded-sm bg-ink text-on-ink",
                  !open && "cursor-pointer"
                )}
              >
                <Icon name="arrow-right" size={16} />
              </span>
            </Tooltip>
          )}
          <span
            className={cx(
              "min-w-52 shrink-0 rounded-sm px-8 py-2 text-center type-title-m",
              TONE[tone]
            )}
          >
            <span aria-hidden>{formatScore(score)}</span>
            <span className="sr-only">{describeScore(score)}</span>
          </span>
        </div>
        <div className="min-w-0 flex-1">
          {!open && (
            <p data-line className="pt-2 type-mono-notation text-primary">
              {moves.map((san, i) => (
                // A shortcut for the mouse. With the keyboard, open the card.
                // Above the button that covers the card, or it takes the mouse.
                <button
                  key={i}
                  type="button"
                  tabIndex={-1}
                  onClick={() => onStep?.(i)}
                  {...hover(i)}
                  className="relative z-1 cursor-pointer rounded-xs pr-8 wash"
                >
                  {/* Black's moves only need a number at the start. */}
                  {i === 0 || !numbered[i].includes("…") ? numbered[i] : san}
                </button>
              ))}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={body}
          aria-label={`Line ${numbered[0]}`}
          onClick={onToggle}
          className={cx(
            "flex size-28 shrink-0 cursor-pointer items-center justify-center rounded-sm focus-ring",
            // The whole closed card opens it.
            !open && "cover-parent"
          )}
        >
          <span
            className={cx(
              "transition-transform motion-fast",
              open && "rotate-180"
            )}
          >
            <Icon name="chevron-down" size={16} />
          </span>
        </button>
      </div>
      <div id={body}>
        {open ? (
          <div className="flex flex-col gap-12 pt-12 appear">
            {idea && <p className="type-body-m text-primary">{idea}</p>}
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
              <IconButton
                size="small"
                variant="ink"
                icon={playing ? "pause" : "play"}
                label={playing ? "Pause" : "Play this line"}
                onClick={onPlay}
              />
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
