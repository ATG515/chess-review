import { countsInStatistics, type GameRecord } from "@/core";
import { getMainTimeClass, MOST_IN_PATTERNS } from "@/lib/stats";

/** What Home's first card is about. These are checked first. */
export const MAIN_GAMES = 20;
const OTHER_GAMES = 20;

/** Every game that Home is about, the newest first. */
export const pickMainGames = (all: GameRecord[]): GameRecord[] => {
  const { main } = split(all);
  return main.slice(0, MOST_IN_PATTERNS);
};

/** The newest of the other kinds. My games shows how they went. */
export const pickOtherGames = (all: GameRecord[]): GameRecord[] =>
  split(all).others.slice(0, OTHER_GAMES);

const split = (all: GameRecord[]) => {
  const games = all
    .filter(countsInStatistics)
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt));
  const timeClass = getMainTimeClass(games);
  return {
    main: games.filter((game) => game.timeClass === timeClass),
    others: games.filter((game) => game.timeClass !== timeClass),
  };
};
