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
    tone: "bg-result-win text-on-signal",
  },
  loss: {
    letter: "L",
    name: "Lost",
    tone: "bg-result-loss text-on-signal",
  },
  draw: { letter: "½", name: "Draw", tone: "bg-result-draw text-primary" },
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
