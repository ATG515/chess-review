import { countsInStatistics, type GameRecord } from "@/core";
import { getMainTimeClass } from "@/lib/stats";

/** Checking takes a phone several seconds a game, so there is a limit. */
export const MOST_GAMES = 40;
/** What Home's patterns are about. */
const MAIN_GAMES = 20;

/**
 * The games to check, in the order to check them: the newest of the kind played
 * most, so that Home has something to show early, then the newest others.
 */
export const pickGames = (all: GameRecord[]): GameRecord[] => {
  const games = all
    .filter(countsInStatistics)
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt));
  const timeClass = getMainTimeClass(games);

  const main = games
    .filter((game) => game.timeClass === timeClass)
    .slice(0, MAIN_GAMES);
  const others = games.filter((game) => !main.includes(game));
  return [...main, ...others].slice(0, MOST_GAMES);
};
