import { cx } from "../lib/cx";

export interface ConditionRow {
  label: string;
  won: number;
  games: number;
}

export interface ConditionsCardProps {
  /** The clearest difference, in one sentence. */
  headline: string;
  /** Pairs to compare. The one that the headline is about is marked. */
  pairs: {
    id: string;
    isClear: boolean;
    rows: [ConditionRow, ConditionRow];
  }[];
}

/** How often the player wins in one setting and in another. */
export function ConditionsCard({ headline, pairs }: ConditionsCardProps) {
  return (
    <section className="flex h-full flex-col gap-20 rounded-2xl bg-surface p-20 text-primary shadow-elevation-1 desktop:p-28">
      <h3 className="type-h4">{headline}</h3>
      <div className="flex flex-1 flex-col justify-between">
        {pairs.map(({ id, isClear, rows }) => (
          // A list of its own: a list's rows can't be grouped.
          <dl
            key={id}
            className="flex flex-col gap-8 border-t border-default py-12"
          >
            {rows.map(({ label, won, games }) => (
              <div key={label} className="flex items-center gap-12">
                <dt className="min-w-0 flex-1 type-body-s">{label}</dt>
                <dd aria-hidden className="h-8 w-76 rounded-xs bg-inset-strong">
                  <span
                    className={cx(
                      "block h-full rounded-xs",
                      isClear ? "bg-result-win" : "bg-result-draw"
                    )}
                    style={{ width: `${(100 * won) / games}%` }}
                  />
                </dd>
                <dd className="min-w-56 text-right type-title-m whitespace-nowrap">
                  {won} of {games}
                </dd>
              </div>
            ))}
          </dl>
        ))}
      </div>
      <p className="type-caption text-secondary">
        Games won, out of games played
      </p>
    </section>
  );
}
