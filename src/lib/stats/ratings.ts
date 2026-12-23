import type { GameRecord, PlayerProfile, TimeClass } from "@/core";

export interface RatingHistory {
  timeClass: TimeClass;
  current: number;
  /** ISO date, if known. */
  lastPlayedAt?: string;
  /** One point per rated game, oldest first. */
  points: RatingPoint[];
  /** The highest of `points`: the best in this period, not the best ever. */
  peak?: RatingPoint;
}

export interface RatingPoint {
  endedAt: string;
  rating: number;
}

const RATED_TIME_CLASSES: TimeClass[] = [
  "rapid",
  "blitz",
  "bullet",
  "classical",
  "daily",
];

/** The rating for every kind of game the player has one in, and how it moved. */
export const getRatingHistories = (
  games: GameRecord[],
  ratings: PlayerProfile["ratings"] = {}
): RatingHistory[] =>
  RATED_TIME_CLASSES.flatMap((timeClass) => {
    const points = games
      .flatMap((game) => {
        const rating = game.userSide && game[game.userSide].ratingAfter;
        return game.timeClass === timeClass && game.rated && rating
          ? [{ endedAt: game.endedAt, rating }]
          : [];
      })
      .sort((a, b) => a.endedAt.localeCompare(b.endedAt));
    const lastPoint = points.at(-1);
    const current = ratings[timeClass]?.rating ?? lastPoint?.rating;
    if (current === undefined) return [];

    return [
      {
        timeClass,
        current,
        lastPlayedAt: ratings[timeClass]?.lastPlayedAt ?? lastPoint?.endedAt,
        points,
        peak: points.reduce<RatingPoint | undefined>(
          (best, point) => (!best || point.rating > best.rating ? point : best),
          undefined
        ),
      },
    ];
  });

/** What one game usually adds or takes, from games in order. */
export const getRatingStep = (games: GameRecord[]): number | undefined => {
  const ratings = games.flatMap((game) => {
    const rating = game.userSide && game[game.userSide].ratingAfter;
    return game.rated && rating ? [rating] : [];
  });
  const steps = ratings
    .slice(1)
    .map((rating, index) => Math.abs(rating - ratings[index]))
    .sort((a, b) => a - b);
  // The middle one, so that a gap in the games doesn't count.
  return steps.length >= 5 ? steps[Math.floor(steps.length / 2)] : undefined;
};
