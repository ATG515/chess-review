import { cx } from "../lib/cx";
import { Tag } from "../tag/Tag";
import { InkAction, type InkActionProps } from "../lib/InkAction";

export interface ReadingCardProps {
  /** "Reading your games" */
  title: string;
  done: number;
  /** Left out while it isn't known yet. The bar then waits. */
  total?: number;
  /** Follows the number: "of 37 games". */
  caption: string;
  /** How long it takes, and what to do meanwhile. */
  wait?: { title: string; body: string };
  action?: InkActionProps;
  /** At the top right: how often this happens, and a promise about it. */
  badge?: { label: string; note?: string };
}

/** More would be too thin to see on a phone. */
const MOST_BARS = 40;

/** Long work, one bar per game. Each bar lights up when its game is done. */
export function ReadingCard({
  title,
  done,
  total,
  caption,
  wait,
  action,
  badge,
}: ReadingCardProps) {
  const bars = Math.min(total || MOST_BARS, MOST_BARS);
  const lit = total ? Math.floor((bars * done) / total) : 0;
  return (
    <section className="flex h-full flex-col justify-between gap-20 rounded-2xl bg-ink p-20 text-on-ink desktop:p-32">
      <div className="grid items-center justify-between gap-12">
        <h2 className="type-overline text-on-ink-muted">{title}</h2>
        {badge && (
          <span data-theme="dark" className="col-start-2 flex justify-self-end">
            <Tag label={badge.label} tone="lime" size="medium" />
          </span>
        )}
        <p className="col-start-1 flex items-baseline gap-12 max-desktop:col-span-2">
          {/* The dark accent, because the card is black in both themes. */}
          <span data-theme="dark" className="type-numeral-l text-accent">
            {done}
          </span>
          <span className="type-h3">{caption}</span>
        </p>
        {badge?.note && (
          <p className="self-start type-body-m text-on-ink-muted max-desktop:col-span-2">
            {badge.note}
          </p>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={total ? done : undefined}
        aria-valuetext={`${done} ${caption}`}
        className="flex h-32 gap-2 desktop:h-40 desktop:gap-6"
      >
        {Array.from({ length: bars }, (_, index) => (
          <span
            key={index}
            className="flex-1 overflow-hidden rounded-xs bg-border-on-ink"
          >
            <span
              className={cx(
                "block size-full bg-signal transition-opacity motion-panel",
                index >= lit && "opacity-0"
              )}
            />
          </span>
        ))}
      </div>
      {(wait || action) && (
        <div className="flex flex-col gap-20 desktop:flex-row desktop:items-end desktop:justify-between">
          {wait && (
            <div className="flex flex-col gap-4">
              <p className="type-title-l">{wait.title}</p>
              <p className="type-body-m text-on-ink-muted">{wait.body}</p>
            </div>
          )}
          {action && (
            <div className="shrink-0">
              <InkAction {...action} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
