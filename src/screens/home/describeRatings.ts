import type { TimeClass } from "@/core";
import type { RatingHistory } from "@/lib/stats";
import type { RatingEntry } from "@/ui";
import { describeDay } from "../game-words";

/** What the card has room for. */
const MOST_RATINGS = 3;

export const describeRatings = (
  histories: RatingHistory[],
  main: TimeClass,
  now: Date
): RatingEntry[] => {
  // Those with games first, then back in their usual order.
  const shown = [...histories]
    .sort((a, b) => getRank(b, main) - getRank(a, main))
    .slice(0, MOST_RATINGS);

  return histories
    .filter((history) => shown.includes(history))
    .map(({ timeClass, current, points, lastPlayedAt }) => ({
      id: timeClass,
      label: capitalise(timeClass),
      rating: current,
      points: points.map(({ rating }) => rating),
      ...(points.length
        ? {
            from: capitalise(describeDay(points[0].endedAt, now)),
            games: `${points.length} ${points.length === 1 ? "game" : "games"}`,
            to: capitalise(describeDay(points[points.length - 1].endedAt, now)),
          }
        : {
            empty: {
              title: lastPlayedAt
                ? `No ${timeClass} games since ${describeMonth(lastPlayedAt)}`
                : `No recent ${timeClass} games`,
              body: "Your graph starts again with your next one.",
            },
          }),
    }));
};

const getRank = ({ timeClass, points }: RatingHistory, main: TimeClass) =>
  timeClass === main ? 2 : Number(points.length > 0);

const describeMonth = (isoDate: string): string =>
  new Date(isoDate).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

export const capitalise = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);
