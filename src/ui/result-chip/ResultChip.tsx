import type { GameOutcome } from "@/core";
import { cx } from "../lib/cx";

export interface ResultChipProps {
  /** From the player's own side. */
  result: GameOutcome;
}

const LOOK: Record<
  GameOutcome,
  { letter: string; name: string; tone: string }
> = {
  win: {
    letter: "W",
    name: "Won",
    tone: "bg-status-success-bg text-status-success",
  },
  loss: {
    letter: "L",
    name: "Lost",
    tone: "bg-status-danger-bg text-status-danger",
  },
  draw: { letter: "½", name: "Draw", tone: "bg-inset text-secondary" },
};

export function ResultChip({ result }: ResultChipProps) {
  const { letter, name, tone } = LOOK[result];
  return (
    <span
      role="img"
      aria-label={name}
      className={cx(
        "grid size-28 shrink-0 place-items-center rounded-sm type-label-s",
        tone
      )}
    >
      {letter}
    </span>
  );
}
