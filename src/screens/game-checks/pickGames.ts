import { countsInStatistics, type GameRecord, type TimeClass } from "@/core";
import { getMainTimeClass, MOST_IN_PATTERNS } from "@/lib/stats";

/** What Home's first card is about. These are checked first. */
export const MAIN_GAMES = 20;
const OTHER_GAMES = 20;

/** Every game that Home is about, the newest first. */
export const pickMainGames = (
  all: GameRecord[],
  wanted?: TimeClass | null
): GameRecord[] => {
  const { main } = split(all, wanted);
  return main.slice(0, MOST_IN_PATTERNS);
};

/** The newest of the other kinds. Review games shows how they went. */
export const pickOtherGames = (
  all: GameRecord[],
  wanted?: TimeClass | null
): GameRecord[] => split(all, wanted).others.slice(0, OTHER_GAMES);

const split = (all: GameRecord[], wanted?: TimeClass | null) => {
  const games = all
    .filter(countsInStatistics)
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt));
  const timeClass = wanted ?? getMainTimeClass(games);
  return {
    main: games.filter((game) => game.timeClass === timeClass),
    others: games.filter((game) => game.timeClass !== timeClass),
  };
};
