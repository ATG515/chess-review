import { cx } from "../lib/cx";

export interface StageRow {
  label: string;
  /** Follows the label, quieter: "as Black". */
  detail?: string;
  /** "2 of 3", or a count. */
  value: string;
  /** 0 to 1. Draws a bar, to compare the rows. */
  share?: number;
}

export interface StageStatsProps {
  title: string;
  rows: StageRow[];
  /** One line instead of the rows, when there are none. */
  empty?: string;
  /** On the black card. */
  onInk?: boolean;
}

export function StageStats({
  title,
  rows,
  empty,
  onInk = false,
}: StageStatsProps) {
  return (
    <div
      // The dark values, whatever the app's theme is.
      data-theme={onInk ? "dark" : undefined}
      className="flex-1 rounded-lg bg-inset px-16 pt-16 pb-4 text-primary"
    >
      <h4
        className={cx(
          "type-label-s",
          onInk ? "text-tertiary" : "text-secondary"
        )}
      >
        {title}
      </h4>
      {rows.length ? (
        <dl className="pt-8">
          {rows.map(({ label, detail, value, share }, index) => (
            <div
              key={`${label} ${detail}`}
              className={cx(
                "flex min-h-44 items-center gap-12",
                index > 0 && "border-t",
                onInk ? "border-on-ink" : "border-default"
              )}
            >
              <dt className="min-w-0 flex-1 type-body-s">
                {label}
                {detail && <span className="text-secondary"> {detail}</span>}
              </dt>
              {share !== undefined && (
                <dd aria-hidden className="h-8 w-76">
                  <span
                    className="block h-full rounded-xs bg-result-loss"
                    style={{ width: `${100 * share}%` }}
                  />
                </dd>
              )}
              <dd
                className={cx(
                  "type-title-m whitespace-nowrap",
                  share !== undefined && "min-w-20 text-right"
                )}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="py-12 type-body-s text-secondary">{empty}</p>
      )}
    </div>
  );
}
