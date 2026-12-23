import { countsInStatistics, type GameRecord } from "@/core";
import { getMainTimeClass, MOST_IN_PATTERNS } from "@/lib/stats";

/** Checking takes a phone several seconds a game, and people wait for these. */
export const MOST_GAMES = 40;
/** What Home's patterns are about. */
const MAIN_GAMES = 20;

/**
 * The games to check, in the order to check them: the newest of the kind played
 * most, so that Home has something to show early, then the newest others.
 */
export const pickGames = (all: GameRecord[]): GameRecord[] => {
  const games = newestFirst(all);
  const timeClass = getMainTimeClass(games);

  const main = games
    .filter((game) => game.timeClass === timeClass)
    .slice(0, MAIN_GAMES);
  const others = games.filter((game) => !main.includes(game));
  return [...main, ...others].slice(0, MOST_GAMES);
};

/** The games to check in the background: all that Home's patterns are about. */
export const pickOlderGames = (all: GameRecord[]): GameRecord[] => {
  const games = newestFirst(all);
  const timeClass = getMainTimeClass(games);
  return games
    .filter((game) => game.timeClass === timeClass)
    .slice(0, MOST_IN_PATTERNS);
};

const newestFirst = (games: GameRecord[]) =>
  games
    .filter(countsInStatistics)
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt));
