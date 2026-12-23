import type { GameId, GameOutcome } from "@/core";
import type { CheckedGame } from "./home";

/** How well the player played lately, whatever the results were. */
export interface Form {
  /** Oldest first. */
  games: { id: GameId; accuracy: number; outcome: GameOutcome }[];
  /** Averages. Missing without such a game. */
  inWins?: number;
  inLosses?: number;
  /** The latest ten games and the ten before them. Missing with fewer. */
  trend?: Record<"now" | "before", { accuracy: number; blunders: number }>;
}

const GAMES_SHOWN = 20;
const HALF = GAMES_SHOWN / 2;

/** `checked` is one time class, oldest first. */
export const getForm = (checked: CheckedGame[]): Form => {
  const last = checked.slice(-GAMES_SHOWN);
  const averageIn = (wanted: GameOutcome) => {
    const games = last.filter(({ outcome }) => outcome === wanted);
    return games.length ? describe(games).accuracy : undefined;
  };
  return {
    games: last.map(({ game, outcome, measures }) => ({
      id: game.id,
      accuracy: measures.accuracy,
      outcome,
    })),
    inWins: averageIn("win"),
    inLosses: averageIn("loss"),
    trend:
      last.length === GAMES_SHOWN
        ? {
            now: describe(last.slice(HALF)),
            before: describe(last.slice(0, HALF)),
          }
        : undefined,
  };
};

const describe = (games: CheckedGame[]) => ({
  accuracy: getMean(games.map(({ measures }) => measures.accuracy)),
  blunders: getMean(games.map(({ measures }) => measures.blunders.length)),
});

const getMean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
