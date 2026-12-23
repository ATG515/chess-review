import type { Side } from "@/core";
import { BoardArrows } from "../board/BoardArrows";
import type { Square } from "../board/position";
import { MiniBoard } from "../mini-board/MiniBoard";
import { Tag } from "../tag/Tag";

export interface PracticeResultProps {
  /** The board after the best move, or before the mistake without one. */
  fen: string;
  side: Side;
  opponent: string;
  /** In standard notation: "Qxe7". */
  playedMove: string;
  /** Leave it out when the player gets to try again. */
  best?: { move: string; from: Square; to: Square };
  outcome: "first-try" | "second-try" | "later-try" | "shown" | "skipped";
}

const OUTCOME = {
  "first-try": { label: "First try", tone: "green" },
  "second-try": { label: "Second try", tone: "neutral" },
  "later-try": { label: "Found it", tone: "neutral" },
  shown: { label: "Shown", tone: "neutral" },
  skipped: { label: "Skipped", tone: "neutral" },
} as const;

/** How one move of a practice went: a tall card, or a flat one on a phone. */
export function PracticeResult({
  fen,
  side,
  opponent,
  playedMove,
  best,
  outcome,
}: PracticeResultProps) {
  const { label, tone } = OUTCOME[outcome];
  return (
    <article className="flex gap-16 rounded-2xl bg-surface p-8 shadow-elevation-1 tablet:flex-col tablet:p-16">
      <div className="relative w-2/5 shrink-0 self-start tablet:w-full">
        <MiniBoard
          fen={fen}
          orientation={side}
          label={best ? `${best.move}, the best move` : `Before ${playedMove}`}
        />
        {best && (
          <BoardArrows
            arrows={[{ ...best, kind: "best" }]}
            orientation={side}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-12 tablet:flex-row tablet:items-center tablet:gap-8">
        <div className="flex w-full min-w-0 flex-1 flex-col gap-2">
          <p className="flex gap-8 type-mono-notation">
            <s className="text-tertiary">
              <span className="sr-only">You played </span>
              {playedMove}
            </s>
            {best && (
              <span className="text-primary">
                <span className="sr-only">Better is </span>
                {best.move}
              </span>
            )}
          </p>
          <p className="truncate type-body-s text-secondary">{opponent}</p>
        </div>
        <Tag label={label} tone={tone} />
      </div>
    </article>
  );
}
