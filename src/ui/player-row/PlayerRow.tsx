import type { Side } from "@/core";
import { CapturedPieces } from "../captured-pieces/CapturedPieces";
import { Clock } from "../clock/Clock";
import { cx } from "../lib/cx";

export interface PlayerRowProps {
  /** "You" for the player whose game it is. */
  name: string;
  side: Side;
  rating?: number;
  /** The board, to work out what this side has taken. */
  fen?: string;
  clock?: { seconds: number; active?: boolean };
}

/** A dot in the piece colour this side plays. */
export function SideDot({ side }: { side: Side }) {
  return (
    <span
      role="img"
      aria-label={side === "white" ? "White" : "Black"}
      className={cx(
        "size-12 shrink-0 rounded-round border border-strong",
        side === "white" ? "bg-piece-white-side" : "bg-piece-black-side"
      )}
    />
  );
}

export function PlayerRow({ name, side, rating, fen, clock }: PlayerRowProps) {
  return (
    <div className="flex h-32 items-center gap-8">
      <SideDot side={side} />
      <span className="truncate type-title-m text-primary">{name}</span>
      {rating !== undefined && (
        <span className="type-mono-notation-s text-secondary">{rating}</span>
      )}
      {fen && <CapturedPieces fen={fen} side={side} />}
      {clock && (
        <span className="ml-auto">
          <Clock
            size="small"
            seconds={clock.seconds}
            state={clock.active ? "active" : "idle"}
            label={name === "You" ? "Your clock" : `${name}’s clock`}
          />
        </span>
      )}
    </div>
  );
}
