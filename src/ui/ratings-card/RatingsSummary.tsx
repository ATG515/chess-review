import { CardFrame } from "../lib/CardFrame";
import { cx } from "../lib/cx";
import { RatingLine } from "./RatingLine";

export interface RatingsSummaryProps {
  /** The first is shown large, with its line if it has two games or more. */
  ratings: { id: string; label: string; rating: number; points: number[] }[];
}

/** The ratings before there are enough games for a graph worth opening. */
export function RatingsSummary({ ratings }: RatingsSummaryProps) {
  const [main, ...others] = ratings;
  if (!main) return null;
  const hasLine = main.points.length > 1;
  return (
    <CardFrame level={2} title={main.label} count={main.rating}>
      {(hasLine || others.length > 0) && (
        <>
          {hasLine && (
            <div className="h-64 py-8">
              <RatingLine points={main.points} />
            </div>
          )}
          {others.map((item, index) => (
            <div
              key={item.id}
              className={cx(
                "flex min-h-44 items-center justify-between gap-12",
                (hasLine || index > 0) && "border-t border-default"
              )}
            >
              <h2 className="min-w-0 truncate type-title-m">{item.label}</h2>
              <p className="type-numeral-xs">{item.rating}</p>
            </div>
          ))}
        </>
      )}
    </CardFrame>
  );
}
