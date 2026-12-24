import { countsInStatistics, type GameRecord } from "@/core";
import { GAMES_NEEDED, getMainTimeClass, MOST_IN_PATTERNS } from "@/lib/stats";
import { nameWait } from "../waits";
import { getPeriodStart, PERIODS, type Period } from "./period";

export interface PeriodCount {
  value: Period;
  label: string;
  /** Of every kind. */
  games: number;
  /** Of the kind played most, which Home is about. */
  main: number;
  /** Whether all of its games are here. */
  isComplete: boolean;
}

/** How many games each period has. `games` holds the newest, without gaps. */
export const countGames = (
  games: GameRecord[],
  /** No older games are left to load. */
  isAll: boolean,
  now?: Date
): PeriodCount[] => {
  const oldest = games.reduce(
    (first, { endedAt }) => (endedAt < first ? endedAt : first),
    "9"
  );
  const counted = games.filter(countsInStatistics);
  return PERIODS.map(({ value, label }) => {
    const start = getPeriodStart(value, now);
    const within = counted.filter(({ endedAt }) => endedAt >= start);
    const timeClass = getMainTimeClass(within);
    return {
      value,
      label,
      games: within.length,
      main: within.filter((game) => game.timeClass === timeClass).length,
      isComplete: isAll || (start !== "" && oldest < start),
    };
  });
};

/**
 * The first period to offer: recent, but with enough games to say something. A
 * phone takes much longer, so there it starts with the shortest.
 */
export const suggestPeriod = (
  counts: PeriodCount[],
  isMobile: boolean
): Period => {
  const needed = isMobile ? GAMES_NEEDED : GAMES_NEEDED * 2;
  const enough = counts
    .slice(isMobile ? 0 : 1)
    .find(({ main, isComplete }) => main >= needed || !isComplete);
  return enough?.value ?? "all";
};

export const describeCount = (
  { games, main, isComplete }: PeriodCount,
  msPerGame: number
): { count: string; detail: string } => {
  const number = games.toLocaleString("en-GB");
  if (!isComplete) {
    return { count: games ? `${number}+ games` : "", detail: "Still counting" };
  }
  const count = games === 1 ? "1 game" : `${number} games`;
  if (main < GAMES_NEEDED) {
    return {
      count: games ? count : "No games",
      detail: "Too few to see your patterns",
    };
  }
  const wait = nameWait(
    Math.ceil((Math.min(main, MOST_IN_PATTERNS) * msPerGame) / 60_000)
  );
  return {
    count,
    detail:
      main > MOST_IN_PATTERNS
        ? `The newest ${MOST_IN_PATTERNS} take ${wait} to check`
        : `Takes ${wait} to check`,
  };
};
