import { CountUp } from "../lib/CountUp";
import { cx } from "../lib/cx";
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
}

/** How the player does in one stage of the game. */
export function StageCard({ title, blunders, isWeakest, stats }: Stage) {
  return (
    <section
      className={cx(
        "flex h-full flex-col rounded-2xl p-8 shadow-elevation-1",
        isWeakest ? "bg-ink text-on-ink" : "bg-surface text-primary"
      )}
    >
      <div className="flex flex-col gap-24 px-16 pt-16 pb-24">
        <div className="flex items-center justify-between">
          <h3 className="type-h4">{title}</h3>
          {isWeakest ? (
            <Tag label="Work here" tone="lime" />
          ) : (
            <Tag label="Holding up" tone="green" />
          )}
        </div>
        <p className="flex items-center gap-12 type-title-m">
          <span
            data-theme={isWeakest ? "dark" : undefined}
            className={cx("type-numeral-m", isWeakest && "text-accent")}
          >
            <CountUp value={blunders} />
          </span>{" "}
          {nameBlunders(blunders)}
        </p>
      </div>
      <StageStats {...stats} onInk={isWeakest} />
    </section>
  );
}

export const nameBlunders = (count: number): string =>
  count === 1 ? "blunder" : "blunders";
