import Link from "next/link";
import type { Side } from "@/core";
import { MiniBoard } from "../mini-board/MiniBoard";
import { Tag, type TagProps } from "../tag/Tag";

/** Passed counts for more than learnt, so only one of them is shown. */
export type EndgameStatus = "learnt" | "passed";

export type EndgameDifficulty = "easy" | "intermediate" | "difficult";

const DIFFICULTY: Record<
  EndgameDifficulty,
  Required<Pick<TagProps, "label" | "tone">>
> = {
  easy: { label: "Easy", tone: "blue" },
  intermediate: { label: "Intermediate", tone: "amber" },
  difficult: { label: "Difficult", tone: "coral" },
};

/** How hard an endgame is. The same words and colours everywhere. */
export const EndgameDifficultyTag = ({
  difficulty,
}: {
  difficulty: EndgameDifficulty;
}) => <Tag {...DIFFICULTY[difficulty]} />;

export interface EndgameCardProps {
  name: string;
  fen: string;
  /** The side the player has. It is at the bottom. */
  side: Side;
  /** What to reach: "Win", "Hold the draw". */
  goal: string;
  difficulty: EndgameDifficulty;
  /** Marks the one to practise now: "Start here", "Next". */
  cue?: string;
  status?: EndgameStatus;
  href: string;
}

/** One endgame to pick. */
export function EndgameCard({
  name,
  fen,
  side,
  goal,
  difficulty,
  cue,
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
        <span className="type-label-s text-secondary">{goal}</span>
        <span className="mt-auto flex flex-wrap items-center gap-4 pt-4">
          <EndgameDifficultyTag difficulty={difficulty} />
          {status === "passed" && (
            <Tag label="Passed" tone="green" icon="check" />
          )}
          {status === "learnt" && <Tag label="Learnt" tone="lime" />}
          {cue && <Tag label={cue} tone="ink" />}
        </span>
      </span>
    </Link>
  );
}
