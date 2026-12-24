import Link from "next/link";
import { memo } from "react";
import type { GameOutcome, Side } from "@/core";
import { Button } from "../button/Button";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";
import { MiniBoard } from "../mini-board/MiniBoard";
import { ResultChip } from "../result-chip/ResultChip";

export interface GameRowProps {
  href: string;
  /** The final position. */
  fen: string;
  /** The side the player had. The board is seen from there. */
  side: Side;
  /** Leave it out when the player wasn't in the game, or it has no result. */
  result?: GameOutcome;
  /** 0 to 100. Leave it out while the game isn't checked. */
  accuracy?: number;
  /** Or both names, for a game between other people: "Ann vs. Bo". */
  opponent: string;
  opponentRating?: number;
  /** Adds a small chip drawing after the name. */
  isComputer?: boolean;
  opening?: string;
  /** Which of the player's accounts, when the list has games of several. */
  account?: string;
  /** "Blitz", or "No clock". */
  timeControl: string;
  moves: number;
  /** "9:39 pm" under a day, or "17 Dec" under any other heading. */
  when: string;
  /** Checks this game. Shown only while it has no accuracy. */
  onCheck?: () => void;
  checking?: boolean;
}

const RESULT = { win: "You won", loss: "You lost", draw: "Draw" };

/**
 * One game in Review games. A table row on a wide screen, two lines on a phone.
 * Remembered, so typing in the search draws only the rows that change.
 */
export const GameRow = memo(function GameRow({
  href,
  fen,
  side,
  result,
  accuracy,
  opponent,
  opponentRating,
  isComputer = false,
  opening,
  account,
  timeControl,
  moves,
  when,
  onCheck,
  checking = false,
}: GameRowProps) {
  const checked = accuracy !== undefined;
  const percent = checked ? Math.round(accuracy) : undefined;
  const moveCount = `${moves} ${moves === 1 ? "move" : "moves"}`;
  const label = [
    result ? `${RESULT[result]} against ${opponent}` : opponent,
    checked ? `${percent}% accuracy` : onCheck && "not checked",
    opening,
    timeControl,
    moveCount,
    when,
    account && `played as ${account}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="group/row relative flex h-80 items-center gap-12 px-16 desktop:h-76 desktop:gap-20 desktop:px-20">
      {/* The whole row is the link. What is drawn on top lets presses through. */}
      <Link
        href={href}
        aria-label={label}
        className="absolute inset-0 rounded-sm focus-ring-inset wash"
      />
      <span className="pointer-events-none size-control-xl shrink-0">
        <MiniBoard fen={fen} orientation={side} />
      </span>
      <span
        aria-hidden
        className="pointer-events-none order-last desktop:order-none"
      >
        {result ? (
          <ResultChip result={result} />
        ) : (
          <span className="block w-28" />
        )}
      </span>

      <span
        aria-hidden
        className={cx(
          "pointer-events-none order-3 shrink-0 items-baseline gap-2 desktop:order-none desktop:flex desktop:w-96 desktop:gap-4",
          checked ? "flex" : "hidden"
        )}
      >
        {checked ? (
          <>
            <span className="type-numeral-xs text-primary desktop:type-numeral-s">
              {percent}
            </span>
            <span className="type-caption text-tertiary desktop:type-label-m desktop:text-secondary">
              %
            </span>
          </>
        ) : (
          onCheck && (
            <span className="type-body-s text-tertiary">Not checked</span>
          )
        )}
      </span>

      <span
        aria-hidden
        className="pointer-events-none flex min-w-0 flex-1 flex-col gap-4 desktop:flex-2 desktop:flex-row desktop:items-center desktop:gap-20"
      >
        <span className="flex min-w-0 items-baseline gap-6 desktop:flex-1 desktop:items-center desktop:gap-8">
          <span
            className={cx(
              "hidden size-12 shrink-0 rounded-round border-2 border-strong desktop:block",
              side === "white" ? "bg-piece-black-side" : "bg-piece-white-side"
            )}
          />
          <span className="truncate type-title-m text-primary desktop:type-title-l">
            {opponent}
          </span>
          {opponentRating !== undefined && (
            <span className="type-mono-meta text-tertiary">
              {opponentRating}
            </span>
          )}
          {isComputer && (
            <span className="self-center text-primary">
              <Icon name="engine" size={16} />
            </span>
          )}
        </span>
        <span className="flex min-w-0 gap-6 type-caption text-secondary desktop:flex-1 desktop:type-body-m">
          <span className="truncate">{opening ?? "Unusual start"}</span>
          {account && (
            <span className="max-w-1/2 shrink-0 truncate text-tertiary">
              · {account}
            </span>
          )}
        </span>
      </span>

      <span
        aria-hidden
        className="pointer-events-none hidden w-64 shrink-0 type-mono-meta text-tertiary desktop:block"
      >
        {timeControl}
      </span>
      <span
        aria-hidden
        className="pointer-events-none hidden w-80 shrink-0 text-right type-mono-meta text-tertiary desktop:block"
      >
        {moveCount}
      </span>

      {!checked && onCheck ? (
        <span className="relative order-4 flex shrink-0 justify-end desktop:order-none desktop:w-96">
          <Button
            label="Check"
            size="small"
            loading={checking}
            onClick={onCheck}
          />
        </span>
      ) : (
        <span
          aria-hidden
          className="pointer-events-none relative hidden h-control-sm w-96 shrink-0 items-center justify-end desktop:flex"
        >
          <span className="flex items-center gap-8 type-body-s whitespace-nowrap text-secondary transition-opacity motion-fast group-focus-within/row:opacity-0 group-hover/row:opacity-0">
            {when}
            <Icon name="chevron-right" size={18} />
          </span>
          <span className="absolute right-0 flex h-control-sm items-center rounded-md bg-ink px-12 type-label-s text-on-ink opacity-0 transition-opacity motion-fast group-focus-within/row:opacity-100 group-hover/row:opacity-100">
            Review
          </span>
        </span>
      )}
    </div>
  );
});

/** The names of the columns. Only a wide screen has columns. */
export function GameRowHeadings() {
  return (
    <div
      aria-hidden
      className="hidden h-32 items-center gap-20 px-20 type-caption text-tertiary desktop:flex"
    >
      <span className="w-control-xl shrink-0" />
      <span className="w-28 shrink-0" />
      <span className="w-96 shrink-0">Your accuracy</span>
      <span className="flex flex-2 gap-20">
        <span className="flex-1">Opponent</span>
        <span className="flex-1">Opening</span>
      </span>
      <span className="w-64 shrink-0" />
      <span className="w-80 shrink-0" />
      <span className="w-96 shrink-0" />
    </div>
  );
}
