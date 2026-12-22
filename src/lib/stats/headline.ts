import type { CheckedGame } from "./home";
import { CLEARLY_AHEAD, CLEARLY_BEHIND, type Stage } from "./measureGame";

/**
 * The pattern Home's headline is about. Only the key is decided here: the
 * wording belongs to the screen.
 */
export type HeadlinePattern =
  | "clock"
  | "slips"
  | "opening"
  | "endgame"
  | "comebacks"
  | "finisher"
  | "rarely-ahead"
  | "neutral";

export interface Headline {
  pattern: HeadlinePattern;
  /** The counts the choice was made from. */
  facts: HeadlineFacts;
}

export interface HeadlineFacts {
  games: number;
  lostOnTime: number;
  ahead: number;
  aheadAndWon: number;
  behind: number;
  behindAndSaved: number;
  pastMove10: number;
  worseAfterMove10: number;
  blunderRates: Record<Stage, number>;
  endgameMoves: number;
}

const MIN_GAMES_PAST_MOVE_10 = 5;
const MIN_ENDGAME_MOVES = 50;

/** `last` is the games in "Your last 20 games". The first match wins. */
export const getHeadline = (last: CheckedGame[]): Headline => {
  const facts = getFacts(last);
  return { pattern: getPattern(facts), facts };
};

export const getPattern = (facts: HeadlineFacts): HeadlinePattern => {
  const { games, blunderRates: rates } = facts;
  const isOften = (count: number, share: number, of = games) =>
    of > 0 && count / of >= share;
  const keepsWins = isOften(facts.aheadAndWon, 0.75, facts.ahead);

  if (isOften(facts.lostOnTime, 0.2)) return "clock";
  if (isOften(facts.ahead, 0.4) && !keepsWins) return "slips";
  if (
    facts.pastMove10 >= MIN_GAMES_PAST_MOVE_10 &&
    isOften(facts.worseAfterMove10, 0.4, facts.pastMove10)
  ) {
    return "opening";
  }
  if (
    facts.endgameMoves >= MIN_ENDGAME_MOVES &&
    rates.endgame >= 5 &&
    rates.endgame > Math.max(rates.opening, rates.middlegame)
  ) {
    return "endgame";
  }
  if (
    isOften(facts.behind, 0.4) &&
    isOften(facts.behindAndSaved, 0.25, facts.behind)
  ) {
    return "comebacks";
  }
  if (isOften(facts.ahead, 0.4)) return "finisher";
  if (isOften(facts.ahead, 0.2) && keepsWins) return "rarely-ahead";
  return "neutral";
};

const getFacts = (last: CheckedGame[]): HeadlineFacts => {
  const count = (matches: (item: CheckedGame) => boolean) =>
    last.filter(matches).length;
  const isAhead = ({ measures }: CheckedGame) =>
    measures.highestWinChance >= CLEARLY_AHEAD;
  const isBehind = ({ measures }: CheckedGame) =>
    measures.lowestWinChance <= CLEARLY_BEHIND;
  const countMoves = (stage: Stage) =>
    last.reduce((sum, { measures }) => sum + measures.movesByStage[stage], 0);
  const getRate = (stage: Stage) => {
    const moves = countMoves(stage);
    const blunders = last
      .flatMap(({ measures }) => measures.blunders)
      .filter((blunder) => blunder.stage === stage).length;
    return moves ? (100 * blunders) / moves : 0;
  };

  return {
    games: last.length,
    lostOnTime: count(
      ({ game, outcome }) => outcome === "loss" && game.ending === "time"
    ),
    ahead: count(isAhead),
    aheadAndWon: count((item) => isAhead(item) && item.outcome === "win"),
    behind: count(isBehind),
    behindAndSaved: count((item) => isBehind(item) && item.outcome !== "loss"),
    pastMove10: count(({ measures }) => measures.afterMove10 !== "over-early"),
    worseAfterMove10: count(({ measures }) => measures.afterMove10 === "worse"),
    blunderRates: {
      opening: getRate("opening"),
      middlegame: getRate("middlegame"),
      endgame: getRate("endgame"),
    },
    endgameMoves: countMoves("endgame"),
  };
};
