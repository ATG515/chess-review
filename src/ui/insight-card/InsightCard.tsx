import type { Side } from "@/core";
import type { Square } from "../board/position";
import { Button } from "../button/Button";
import { CountUp } from "../lib/CountUp";
import { PlayedAndBetter } from "../lib/PlayedAndBetter";
import { MiniBoard } from "../mini-board/MiniBoard";

export interface InsightCardProps {
  /** "20", with "of 54 chances missed" beside it. */
  count: number;
  countLabel: string;
  /** The habit, in one sentence. */
  title: string;
  /** What to do about it, in one or two sentences. */
  advice: string;
  /** The clearest case, from the player's own games. */
  example?: {
    /** The board before the move, seen from the player's side. */
    fen: string;
    side: Side;
    /** The better move, marked on the board. */
    better: { move: string; from: Square; to: Square };
    played: string;
    /** "Against Anna, move 25" */
    source: string;
    href: string;
  };
  /** The way to every case: "See all 20 missed chances". */
  all?: { label: string; href: string };
}

/** One habit that costs the player games, with a case of it. */
export function InsightCard({
  count,
  countLabel,
  title,
  advice,
  example,
  all,
}: InsightCardProps) {
  return (
    <section className="flex h-full flex-col rounded-2xl bg-surface p-8 text-primary shadow-elevation-1">
      <div className="flex flex-1 flex-col gap-16 px-16 pt-16 pb-24">
        <p className="flex items-center gap-12 type-body-s text-secondary">
          <span className="type-numeral-m text-primary">
            <CountUp value={count} />
          </span>{" "}
          {countLabel}
        </p>
        <div className="flex flex-col gap-8">
          <h3 className="type-h4">{title}</h3>
          <p className="type-body-m text-secondary">{advice}</p>
        </div>
      </div>
      {example && (
        <div className="flex gap-16 rounded-lg bg-inset p-16">
          <div className="w-128 shrink-0">
            <MiniBoard
              fen={example.fen}
              orientation={example.side}
              lastMove={example.better}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-12">
            <div className="flex flex-col gap-8">
              <p className="line-clamp-2 type-caption break-words text-secondary">
                {example.source}
              </p>
              <PlayedAndBetter
                played={example.played}
                better={example.better.move}
              />
            </div>
            <span>
              <Button label="See the move" size="small" href={example.href} />
            </span>
          </div>
        </div>
      )}
      {all && (
        <div className="pt-8">
          <Button
            label={all.label}
            variant="ghost"
            trailingIcon="arrow-right"
            fullWidth
            href={all.href}
          />
        </div>
      )}
    </section>
  );
}
