import { CardFrame } from "../lib/CardFrame";
import { Tag } from "../tag/Tag";
import { type StageRow, StageStats } from "./StageStats";

export type { StageRow } from "./StageStats";

export interface Stage {
  id: string;
  /** "Opening", "Middlegame" or "Endgame". */
  title: string;
  blunders: number;
  /** The one stage to work on. It gets the black card. */
  isWeakest: boolean;
  stats: { title: string; rows: StageRow[]; empty?: string };
  /** The screen about this stage. */
  href: string;
}

/** How the player does in one stage of the game. The whole card opens it. */
export function StageCard({ title, blunders, isWeakest, stats, href }: Stage) {
  return (
    <CardFrame
      title={title}
      href={href}
      tag={
        isWeakest ? (
          <Tag label="Work here" tone="lime" />
        ) : (
          <Tag label="Holding up" tone="green" />
        )
      }
      count={blunders}
      caption={nameBlunders(blunders)}
      onInk={isWeakest}
    >
      <StageStats {...stats} onInk={isWeakest} />
    </CardFrame>
  );
}

export const nameBlunders = (count: number): string =>
  count === 1 ? "blunder" : "blunders";
