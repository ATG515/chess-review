import Link from "next/link";
import type { Side } from "@/core";
import { MiniBoard } from "../mini-board/MiniBoard";
import { Tag } from "../tag/Tag";

/** Passed counts for more than learnt, so only one of them is shown. */
export type EndgameStatus = "learnt" | "passed";

export interface EndgameCardProps {
  name: string;
  fen: string;
  /** The side the player has. It is at the bottom. */
  side: Side;
  /** What to reach: "Win", "Hold the draw". */
  goal: string;
  status?: EndgameStatus;
  href: string;
}

/** One endgame to pick. */
export function EndgameCard({
  name,
  fen,
  side,
  goal,
  status,
  href,
}: EndgameCardProps) {
  return (
    <Link
      href={href}
      className="flex w-full flex-col gap-8 rounded-lg bg-inset p-8 pb-12 focus-ring wash tablet:gap-12 tablet:p-12 tablet:pb-16"
    >
      <MiniBoard fen={fen} orientation={side} />
      <span className="flex flex-1 flex-col gap-4 px-2 tablet:px-4">
        <span className="type-title-m text-primary">{name}</span>
        <span className="mt-auto flex min-h-24 flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <span className="type-label-s text-secondary">{goal}</span>
          {status === "passed" && (
            <Tag label="Passed" tone="green" icon="check" />
          )}
          {status === "learnt" && <Tag label="Learnt" tone="lime" />}
        </span>
      </span>
    </Link>
  );
}
