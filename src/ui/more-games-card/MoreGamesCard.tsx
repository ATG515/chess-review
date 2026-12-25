import { ProgressBar } from "../progress-bar/ProgressBar";

export interface MoreGamesCardProps {
  /** "Stats from 100 games so far" */
  title: string;
  /** When the statistics change next, and what to do until then. */
  body: string;
  done: number;
  total: number;
}

/** Says that what follows is from some of the games, and how far the rest is. */
export function MoreGamesCard({
  title,
  body,
  done,
  total,
}: MoreGamesCardProps) {
  const count = `${done} of ${total} games read`;
  return (
    <section className="flex flex-col gap-16 rounded-2xl bg-surface p-20 text-primary shadow-elevation-1 tablet:p-24">
      <div className="flex flex-col gap-4 tablet:flex-row tablet:items-baseline tablet:justify-between tablet:gap-16">
        <h2 className="type-title-l">{title}</h2>
        <p className="type-body-m text-secondary">{count}</p>
      </div>
      <ProgressBar value={(100 * done) / total} label={count} />
      <p className="type-body-m text-secondary">{body}</p>
    </section>
  );
}
