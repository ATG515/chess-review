import type { GameRecord } from "@/core";
import { getContext, standingFor } from "./context";
import { explainMove, moveAt } from "./index";
import { findMistake, themeOf } from "./mistakes";
import { play } from "./position";
import type { GameToExplain, MistakeTheme } from "./types";

/** How a game went, in the player's own terms. */
export interface GameSummary {
  headline: { first: string; second?: string };
  /** Two to four sentences. */
  story: string;
}

/** What is known about a game besides its moves. */
export type AboutGame = Pick<
  GameRecord,
  "winner" | "ending" | "clocks" | "timeControl"
>;

/** A move that gave away at least this much win chance, in points. */
const COSTLY = 10;
const WINNING = 80;
const LOSING = 20;
const OPENING_PLIES = 20;
/** Seconds. Quicker than this is hardly a look at the board. */
export const QUICK = 5;

export interface CostlyMove {
  ply: number;
  lost: number;
  theme?: MistakeTheme;
  /** Seconds spent on it, and left after it. */
  spent?: number;
  left?: number;
}

/** "16… Bc6" */
export const nameMove = ({ fens, uciMoves }: GameToExplain, ply: number) => {
  const [, turn, , , , number] = fens[ply - 1].split(" ");
  const san = play(fens[ply - 1], uciMoves[ply - 1])?.san ?? "";
  return `${number}${turn === "b" ? "…" : "."} ${san}`;
};

export const moveNumberAt = ({ fens }: GameToExplain, ply: number) =>
  Number(fens[Math.max(0, ply - 1)].split(" ")[5]);

/** The player's own chance of winning on every board. White's for nobody. */
export const chancesOf = ({ analysis, userSide }: GameToExplain): number[] => {
  let last = 50;
  return analysis.positions.map(({ lines }) => {
    last = lines[0]?.whiteWinChance ?? last;
    return userSide === "black" ? 100 - last : last;
  });
};

/** Seconds each move took, when the game kept a clock. */
export const readClocks = ({ clocks, timeControl }: AboutGame) => {
  const [, start, extra] = /^(\d+)(?:\+(\d+))?$/.exec(timeControl) ?? [];
  if (!clocks?.length || !start) return undefined;
  return {
    start: Number(start),
    spent: clocks.map((left, i) =>
      Math.max(0, (clocks[i - 2] ?? Number(start)) + Number(extra ?? 0) - left)
    ),
    left: clocks,
  };
};

/** The moves that cost the player most, biggest first. */
export const costlyMoves = (
  game: GameToExplain,
  about: AboutGame
): CostlyMove[] => {
  const clock = readClocks(about);
  return game.analysis.moves
    .filter(({ side }) => side === game.userSide)
    .map((move) => ({
      ply: move.ply,
      lost: move.winChanceBefore - move.winChanceAfter,
    }))
    .filter(({ lost }) => lost >= COSTLY)
    .sort((a, b) => b.lost - a.lost)
    .map((move) => {
      const context = getContext(moveAt(game, move.ply));
      return {
        ...move,
        theme: context && themeOf(findMistake(context)),
        spent: clock?.spent[move.ply - 1],
        left: clock?.left[move.ply - 1],
      };
    });
};

const NUMBERS = ["", "one", "two", "three", "four", "five", "six", "seven"];
export const inWords = (count: number) => NUMBERS[count] ?? String(count);

/** Close enough to even that the game was still open. */
const STILL_OPEN = 45;

/**
 * The costly move after which the side that lost never got back into the game.
 * Undefined when there was no such move.
 */
export const findTurningPoint = (
  game: GameToExplain,
  { winner }: AboutGame
): number | undefined => {
  if (winner !== "white" && winner !== "black") return undefined;
  const isWinnerMine = (game.userSide ?? "white") === winner;
  const chances = chancesOf(game).map((c) => (isWinnerMine ? 100 - c : c));
  const lastOpen = chances.map((c) => c >= STILL_OPEN).lastIndexOf(true);
  return game.analysis.moves.find(
    ({ ply, side, winChanceBefore, winChanceAfter }) =>
      ply > lastOpen &&
      side !== winner &&
      winChanceBefore - winChanceAfter >= COSTLY
  )?.ply;
};

const ENDINGS: Partial<Record<GameRecord["ending"], string>> = {
  checkmate: " by checkmate",
  resignation: " by resignation",
  time: " on time",
  stalemate: " by stalemate",
  repetition: " by repetition",
  "insufficient-material": ", with too few pieces left to checkmate",
  "fifty-moves": " by the fifty-move rule",
  agreement: " by agreement",
};

export const describeEnding = (
  game: GameToExplain,
  { winner, ending }: AboutGame
): string | undefined => {
  if (!winner) return undefined;
  const how = ENDINGS[ending] ?? "";
  const when = ` on move ${moveNumberAt(game, game.uciMoves.length)}`;
  if (winner === "draw") return `The game was drawn${how}${when}.`;
  const who =
    winner === game.userSide ? "You" : winner === "white" ? "White" : "Black";
  return `${who} won${how}${when}.`;
};

const findHeadline = (
  game: GameToExplain,
  { winner }: AboutGame
): GameSummary["headline"] => {
  const { userSide } = game;
  if (!userSide || !winner) return { first: "How the game went" };
  // The last board says who won, not how it felt on the way.
  const chances = chancesOf(game).slice(0, -1);
  const [low, high] = [Math.min(...chances), Math.max(...chances)];
  if (winner === "draw") {
    if (high >= WINNING) {
      return { first: "You were winning,", second: "but it ended level." };
    }
    if (low <= LOSING) {
      return { first: "You were in trouble", second: "and held the draw." };
    }
    return { first: "An even game", second: "to the end." };
  }
  if (winner === userSide) {
    if (low <= LOSING) {
      return { first: "You were losing,", second: "and turned it around." };
    }
    if (low >= 40) {
      return { first: "A steady win", second: "from start to finish." };
    }
    return { first: "You won", second: "after some shaky moments." };
  }
  if (high >= WINNING) {
    return { first: "You were winning,", second: "and it slipped away." };
  }
  if (high <= 60) {
    return {
      first: `${winner === "white" ? "White" : "Black"} took over`,
      second: "and never let go.",
    };
  }
  return { first: "A close game", second: "that turned against you." };
};

export const STANDINGS = {
  winning: "well ahead",
  ahead: "a little ahead",
  level: "level",
  behind: "a little behind",
  losing: "well behind",
};

export const standingAt = (game: GameToExplain, ply: number) => {
  const chance = chancesOf(game)[ply];
  const line = { whiteWinChance: chance, moves: [], depth: 0 };
  return STANDINGS[standingFor(line, "w")];
};

/** The app's own summary. Always there, and shown until the AI has written. */
export const summariseGame = (
  game: GameToExplain,
  about: AboutGame
): GameSummary => {
  const me = game.userSide ? "you were" : "White was";
  const story: string[] = [];
  if (game.uciMoves.length > OPENING_PLIES) {
    const standing = standingAt(game, OPENING_PLIES);
    story.push(
      standing === "level"
        ? "After ten moves the game was level."
        : `After ten moves ${me} ${standing}.`
    );
  }
  const turn = findTurningPoint(game, about);
  if (turn) {
    story.push(
      `It turned for good with ${nameMove(game, turn)}. ${explainMove(game, turn).text}`
    );
  }
  const ending = describeEnding(game, about);
  if (ending) story.push(ending);
  return {
    headline: findHeadline(game, about),
    story: story.join(" "),
  };
};
