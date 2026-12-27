import Link from "next/link";
import type { Side } from "@/core";
import type { Square } from "../board/position";
import { MiniBoard } from "../mini-board/MiniBoard";
import { StepBar } from "../step-bar/StepBar";

export interface OpeningCardProps {
  name: string;
  /** The moves that make it: "1.e4 e5 2.Nf3 Nc6 3.Bc4". */
  moves: string;
  fen: string;
  lastMove?: { from: Square; to: Square };
  /** The side the player learns it for. */
  side?: Side;
  lines: number;
  /** Lines learnt so far. Leave it out until the player has started. */
  learnt?: number;
  href: string;
}

/** One opening to pick. */
export function OpeningCard({
  name,
  moves,
  fen,
  lastMove,
  side = "white",
  lines,
  learnt,
  href,
}: OpeningCardProps) {
  const started = learnt !== undefined;
  return (
    <Link
      href={href}
      className="flex flex-col gap-8 rounded-lg bg-inset p-8 pb-12 focus-ring wash tablet:gap-16 tablet:p-12 tablet:pb-16"
    >
      <MiniBoard fen={fen} lastMove={lastMove} orientation={side} />
      <span className="flex flex-wrap items-baseline gap-x-12 gap-y-4 px-2 tablet:px-4">
        <span className="w-full type-title-m text-primary tablet:w-auto tablet:flex-1">
          {name}
        </span>
        <span className="order-1 w-full type-label-s text-secondary tablet:order-none tablet:w-auto">
          {started ? `${learnt} of ${lines} lines learnt` : `${lines} lines`}
        </span>
        <span className="w-full type-mono-notation-s text-secondary">
          {moves}
        </span>
        {started && (
          <span className="order-1 w-full pt-6">
            <StepBar
              label="Lines learnt"
              steps={Array.from({ length: lines }, (_, index) =>
                index < learnt ? "done" : "waiting"
              )}
            />
          </span>
        )}
      </span>
    </Link>
  );
}
