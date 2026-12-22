export interface RatingLineProps {
  /** Oldest first. One point per game. */
  points: number[];
  /** Names the highest point, unless it is the latest one. */
  showPeak?: boolean;
}

/** The rating over time. Fills the box it is put in. */
export function RatingLine({ points, showPeak = false }: RatingLineProps) {
  const highest = Math.max(...points);
  const lowest = Math.min(...points);
  const last = points.length - 1;
  const getX = (index: number) => (last ? (100 * index) / last : 100);
  const getY = (rating: number) =>
    highest === lowest ? 50 : (100 * (highest - rating)) / (highest - lowest);
  const place = (index: number) => ({
    left: `${getX(index)}%`,
    top: `${getY(points[index])}%`,
  });
  const peak = points.indexOf(highest);
  const isPeakLate = getX(peak) > 80;

  return (
    <span aria-hidden className="block size-full px-6">
      <span className="relative block size-full">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute size-full overflow-visible fill-none stroke-current text-primary"
        >
          <polyline
            points={points
              .map((rating, index) => `${getX(index)},${getY(rating)}`)
              .join(" ")}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {showPeak && points[last] !== highest && (
          <span className="absolute" style={place(peak)}>
            <span className="absolute size-8 -translate-1/2 rounded-round bg-border-strong" />
            <span
              className={
                isPeakLate
                  ? "absolute right-8 -translate-y-1/2 type-label-xs text-primary"
                  : "absolute left-8 -translate-y-1/2 type-label-xs text-primary"
              }
            >
              {highest}
            </span>
          </span>
        )}
        <span
          className="absolute size-12 -translate-1/2 rounded-round border-2 border-strong bg-signal"
          style={place(last)}
        />
      </span>
    </span>
  );
}
