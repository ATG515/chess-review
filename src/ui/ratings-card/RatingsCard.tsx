import { useId, useState } from "react";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";
import { slideLayout } from "../lib/slideLayout";
import { RatingLine } from "./RatingLine";

export interface RatingEntry {
  id: string;
  /** "Rapid", or "Rapid · Lichess" when there are several accounts. */
  label: string;
  rating: number;
  /** The rating after each game, oldest first. */
  points: number[];
  /** What is under the graph: "2 Dec", "31 games", "21 Dec". */
  from?: string;
  games?: string;
  to?: string;
  /** Shown instead of a graph when there are no games. */
  empty?: { title: string; body: string };
}

export interface RatingsCardProps {
  /** Up to three, so the card keeps its height. */
  ratings: RatingEntry[];
  /** The one that is open at first. The first one if left out. */
  initialOpen?: string;
}

/** One rating is always open, so the card never changes height. */
export function RatingsCard({ ratings, initialOpen }: RatingsCardProps) {
  const id = useId();
  const [chosen, setChosen] = useState(initialOpen);
  const open = ratings.find((item) => item.id === chosen) ?? ratings[0];

  return (
    <section
      aria-label="Your ratings"
      className="rounded-2xl bg-surface px-24 py-12 text-primary shadow-elevation-1"
    >
      {ratings.map((item, index) => {
        const isOpen = item === open;
        const panel = `${id}-${item.id}`;
        return (
          <div
            key={item.id}
            data-slide
            className={cx(index > 0 && "border-t border-subtle")}
          >
            <h2>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={isOpen ? panel : undefined}
                aria-disabled={isOpen}
                onClick={() => {
                  if (!isOpen) slideLayout(() => setChosen(item.id));
                }}
                className={cx(
                  "flex h-64 w-full items-center gap-12 rounded-md text-left focus-ring",
                  !isOpen && "cursor-pointer"
                )}
              >
                <span className="min-w-0 flex-1 truncate type-title-m">
                  {item.label}
                </span>
                <span
                  className={cx(
                    "origin-right type-numeral-s transition-transform motion-panel",
                    !isOpen && "scale-67"
                  )}
                >
                  {item.rating}
                </span>
                <span
                  className={cx(
                    "text-icon-primary grid transition-transform motion-panel",
                    isOpen && "rotate-180"
                  )}
                >
                  <Icon name="chevron-down" size={16} />
                </span>
              </button>
            </h2>
            {isOpen && (
              <div
                id={panel}
                className="pb-28 transition-opacity motion-panel starting:opacity-0"
              >
                {item.empty || !item.points.length ? (
                  <div className="mt-8 mb-1 flex h-128 flex-col items-center justify-center gap-4 rounded-lg bg-inset p-16 text-center">
                    <p className="type-title-m">{item.empty?.title}</p>
                    <p className="type-caption text-secondary">
                      {item.empty?.body}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="border-b border-default pt-20 pb-12">
                      <div className="h-80">
                        <RatingLine points={item.points} showPeak />
                      </div>
                    </div>
                    <p className="flex justify-between pt-8 type-caption text-secondary">
                      <span>{item.from}</span>
                      <span>{item.games}</span>
                      <span>{item.to}</span>
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
