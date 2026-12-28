import type { Side } from "@/core";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";
import { SideDot } from "../player-row/PlayerRow";
import { Tag } from "../tag/Tag";

export interface MoveChoice {
  san: string;
  /** With its number: "3…Nf6". */
  label: string;
  /** The reason for it, without a full stop. */
  why: string;
  /** Only for the one to play: "Main line", or "Best". */
  tag?: string;
  /** How often it is played, 0 to 100. */
  share?: number;
  /** Seen on the board, or also passed in practice. */
  progress?: "seen" | "learnt";
  /** Not part of the opening's lines. Greyed, so that the others stand out. */
  isSideline?: boolean;
}

export interface MoveChoicesProps {
  /** "Your moves", or "Black’s moves". */
  title: string;
  side: Side;
  moves: MoveChoice[];
  /** Said when there are no moves to show. */
  empty?: string;
  onPlay: (san: string) => void;
  /** Rested on or focused, to show it on the board. Undefined once left. */
  onPoint?: (san: string | undefined) => void;
}

/** The moves that can be played now, each with its reason. */
export function MoveChoices({
  title,
  side,
  moves,
  empty,
  onPlay,
  onPoint,
}: MoveChoicesProps) {
  const hasShares = moves.some(({ share }) => share !== undefined);
  const hasProgress = moves.some(({ progress }) => progress);
  // Where every move is a sideline, the word tells nothing apart.
  const hasBoth = moves.some(({ isSideline }) => !isSideline);
  return (
    <section
      aria-label={title}
      className="flex shrink-0 flex-col gap-4 rounded-2xl bg-surface px-8 py-16 shadow-elevation-1 desktop:px-12"
    >
      <div className="flex items-baseline justify-between gap-12 px-12 pb-4">
        <h2 className="type-title-m text-primary">{title}</h2>
        {hasShares && (
          <p className="type-body-s text-secondary">How often it’s played</p>
        )}
      </div>
      {!moves.length && empty && (
        <p role="status" className="px-12 pb-4 type-body-m text-secondary">
          {empty}
        </p>
      )}
      <ul
        className="flex flex-col gap-4"
        onPointerLeave={() => onPoint?.(undefined)}
      >
        {moves.map(({ san, label, why, tag, share, progress, isSideline }) => (
          <li key={san}>
            <button
              type="button"
              onClick={() => onPlay(san)}
              onPointerEnter={({ pointerType }) => {
                if (pointerType === "mouse") onPoint?.(san);
              }}
              onFocus={() => onPoint?.(san)}
              onBlur={() => onPoint?.(undefined)}
              className={cx(
                "flex min-h-44 w-full cursor-pointer items-center gap-8 rounded-md px-12 py-8 text-left focus-ring-inset wash desktop:min-h-40 desktop:gap-12",
                isSideline ? "text-tertiary" : "bg-inset text-primary"
              )}
            >
              <span className={cx("flex", isSideline && "opacity-40")}>
                <SideDot side={side} />
              </span>
              <span className="w-64 shrink-0 type-mono-notation">{label}</span>
              <span className="min-w-0 flex-1 type-body-m desktop:truncate">
                {why}
              </span>
              {tag ? (
                <Tag label={tag} tone="lime" />
              ) : (
                isSideline && hasBoth && <Tag label="Sideline" />
              )}
              {hasShares && (
                <span className="w-32 shrink-0 text-right type-mono-meta text-secondary">
                  {share !== undefined && `${share}%`}
                </span>
              )}
              {hasProgress && (
                <span
                  className={cx(
                    "grid w-16 shrink-0 place-items-center",
                    progress === "learnt"
                      ? "text-status-success"
                      : "text-secondary"
                  )}
                >
                  {progress && (
                    <>
                      <Icon
                        name={progress === "learnt" ? "check" : "eye"}
                        size={16}
                      />
                      <span className="sr-only">
                        {progress === "learnt" ? "Learnt" : "Seen"}
                      </span>
                    </>
                  )}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
