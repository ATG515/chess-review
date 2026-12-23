import { RatingLine } from "./RatingLine";

export interface RatingsSummaryProps {
  /** The first is shown large, with its line if it has two games or more. */
  ratings: { id: string; label: string; rating: number; points: number[] }[];
}

/** The ratings before there are enough games for a graph worth opening. */
export function RatingsSummary({ ratings }: RatingsSummaryProps) {
  const [main, ...others] = ratings;
  if (!main) return null;
  return (
    <section
      aria-label="Your ratings"
      className="flex flex-col justify-between gap-20 rounded-2xl bg-surface p-24 text-primary shadow-elevation-1"
    >
      <div className="flex flex-col gap-12">
        <h2 className="type-title-m">{main.label}</h2>
        <p className="type-numeral-m">{main.rating}</p>
        {main.points.length > 1 && (
          <div className="h-64 py-8">
            <RatingLine points={main.points} />
          </div>
        )}
      </div>
      {others.map((item) => (
        <div
          key={item.id}
          className="flex items-center justify-between gap-12 border-t border-subtle pt-20"
        >
          <h2 className="min-w-0 truncate type-title-m">{item.label}</h2>
          <p className="type-numeral-xs">{item.rating}</p>
        </div>
      ))}
    </section>
  );
}
