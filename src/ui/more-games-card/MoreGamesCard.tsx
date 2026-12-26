import { cx } from "../lib/cx";
import { ProgressBar } from "../progress-bar/ProgressBar";

export interface MoreGamesCardProps {
  /** "Stats from 100 games so far" */
  title: string;
  /** When the statistics change next, and what to do until then. */
  body: string;
  done: number;
  total: number;
  /** The statistics change each time this many more are read. */
  step: number;
}

/** Says that what follows is from some of the games, and how far the rest is. */
export function MoreGamesCard({
  title,
  body,
  done,
  total,
  step,
}: MoreGamesCardProps) {
  const count = `${done} of ${total} games read`;
  const toShare = (games: number) => (100 * games) / total;
  const steps = Array.from(
    { length: Math.ceil(total / step) - 1 },
    (_, index) => (index + 1) * step
  );
  // The total has a number too, unless it would touch the last step's.
  const isEndFree = total - (steps.at(-1) ?? 0) >= step / 2;
  return (
    <section className="flex flex-col gap-16 rounded-2xl bg-surface p-20 text-primary shadow-elevation-1 tablet:p-24">
      <div className="flex flex-col gap-4 tablet:flex-row tablet:items-baseline tablet:justify-between tablet:gap-16">
        <h2 className="type-title-l">{title}</h2>
        <p className="type-body-m text-secondary">{count}</p>
      </div>
      <div className="flex flex-col gap-4">
        <ProgressBar
          value={toShare(done)}
          label={count}
          marks={steps.map(toShare)}
        />
        {/* The bar has the count in words. */}
        <div aria-hidden className="relative h-20 type-label-s">
          {steps.map((games) => (
            <span
              key={games}
              className={cx(
                "absolute top-0 -translate-x-1/2",
                games <= done ? "text-primary" : "text-secondary"
              )}
              style={{ left: `${toShare(games)}%` }}
            >
              {games}
            </span>
          ))}
          {isEndFree && (
            <span className="absolute top-0 right-0 text-secondary">
              {total}
            </span>
          )}
        </div>
      </div>
      <p className="type-body-m text-secondary">{body}</p>
    </section>
  );
}
