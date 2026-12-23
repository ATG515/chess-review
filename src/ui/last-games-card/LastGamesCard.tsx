import { InkAction, type InkActionProps } from "../lib/InkAction";
import { type Mark, ResultMark } from "../lib/ResultMark";

export interface LastGamesCardProps {
  /** "Your last 20 rapid games" */
  title: string;
  /** What they show, in one sentence. */
  headline: string;
  /** What it means for the player, under the headline. */
  note?: string;
  /** Oldest first. "none" is a game in which the player was never clearly ahead. */
  games: { id: string; mark: Mark }[];
  /** Left out when there is nothing to practise. */
  action?: InkActionProps;
}

const LEGEND: { mark: Mark; label: string }[] = [
  { mark: "win", label: "You were winning, and won" },
  { mark: "draw", label: "You were winning, and drew" },
  { mark: "loss", label: "You were winning, and lost" },
  { mark: "none", label: "You were never clearly ahead" },
];

export function LastGamesCard({
  title,
  headline,
  note,
  games,
  action,
}: LastGamesCardProps) {
  const rows = LEGEND.map((row) => ({
    ...row,
    count: games.filter(({ mark }) => mark === row.mark).length,
  })).filter(({ mark, count }) => mark !== "draw" || count > 0);

  return (
    <section className="flex h-full flex-col gap-20 rounded-2xl bg-ink p-20 text-on-ink desktop:grid desktop:grid-cols-5 desktop:gap-x-40 desktop:px-32 desktop:py-28">
      <div className="flex flex-col gap-8 desktop:col-span-3 desktop:gap-12">
        <h2 className="type-overline text-on-ink-muted">{title}</h2>
        <p className="type-h2">{headline}</p>
        {note && <p className="type-body-m text-on-ink-muted">{note}</p>}
      </div>
      <div className="flex flex-col justify-between gap-20 desktop:col-span-2 desktop:col-start-4 desktop:row-span-2 desktop:row-start-1">
        <div
          aria-hidden
          className="grid justify-between gap-y-8"
          style={{ gridTemplateColumns: "repeat(10, auto)" }}
        >
          {games.map(({ id, mark }) => (
            <ResultMark
              key={id}
              mark={mark}
              size="size-24 desktop:size-20"
              pixels={20}
            />
          ))}
        </div>
        <dl>
          {rows.map(({ mark, label, count }) => (
            <div
              key={mark}
              className={
                rows.length > 3
                  ? "flex h-48 items-center gap-12 border-t border-on-ink"
                  : "flex h-48 items-center gap-12 border-t border-on-ink desktop:h-64"
              }
            >
              <dt className="flex flex-1 items-center gap-12 type-body-s">
                <ResultMark mark={mark} size="size-12" pixels={12} />
                {label}
              </dt>
              <dd className="type-numeral-s">{count}</dd>
            </div>
          ))}
        </dl>
      </div>
      {action && (
        <div className="desktop:col-span-3 desktop:self-end">
          <InkAction {...action} />
        </div>
      )}
    </section>
  );
}
