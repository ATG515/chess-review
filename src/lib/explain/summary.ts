import type { GameRecord } from "@/core";
import { getContext, standingFor } from "./context";
import { explainMove, moveAt } from "./index";
import { findMistake, themeOf } from "./mistakes";
import { play } from "./position";
import type { GameToExplain, MistakeTheme } from "./types";

/** How a game went, in the player's own terms, and what to take from it. */
export interface GameSummary {
  headline: { first: string; second?: string };
  /** Two to four sentences. */
  story: string;
  /** At most two, the most useful first. Empty when nobody is "you". */
  lessons: Lesson[];
}

export interface Lesson {
  title: string;
  text: string;
  /** The move that shows it best. */
  ply: number;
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
const QUICK = 5;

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
const readClocks = ({ clocks, timeControl }: AboutGame) => {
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

const LESSONS: Record<MistakeTheme, { title: string; advice: string }> = {
  leftSomething: {
    title: "Check what you leave behind",
    advice:
      "Before you let go of a piece, see what it was protecting and what can take it.",
  },
  tactic: {
    title: "Look for their strongest reply",
    advice:
      "Before you move, look at every check and capture your opponent would have next.",
  },
  missedMaterial: {
    title: "Look for captures first",
    advice: "Start each turn with the checks and captures you have.",
  },
  weakened: {
    title: "Look after your king",
    advice: "Castle early, and think twice before moving the pawns around it.",
  },
};

const NUMBERS = ["", "one", "two", "three", "four", "five", "six", "seven"];
const inWords = (count: number) => NUMBERS[count] ?? String(count);

const times = (count: number) =>
  count === 1 ? "once" : count === 2 ? "twice" : `${inWords(count)} times`;

const HAPPENED: Record<MistakeTheme, string> = {
  leftSomething: "You left something to take",
  tactic: "You allowed a strong reply",
  missedMaterial: "You missed a chance to win material",
  weakened: "You weakened your king",
};

const findLessons = (game: GameToExplain, about: AboutGame): Lesson[] => {
  const costly = costlyMoves(game, about);
  const lessons: (Lesson & { weight: number })[] = [];

  for (const theme of Object.keys(LESSONS) as MistakeTheme[]) {
    const moves = costly.filter((move) => move.theme === theme);
    if (!moves.length) continue;
    const { title, advice } = LESSONS[theme];
    const [worst] = moves;
    lessons.push({
      title,
      text: `${HAPPENED[theme]} ${times(moves.length)}${moves.length > 1 ? ", most of all" : ""} with ${nameMove(game, worst.ply)}. ${advice}`,
      ply: worst.ply,
      weight: moves.reduce((sum, { lost }) => sum + lost, 0),
    });
  }

  const start = readClocks(about)?.start ?? 0;
  const rushed = costly.filter(
    ({ spent, left }) =>
      spent !== undefined && spent <= QUICK && left! > Math.max(30, start / 5)
  );
  if (rushed.length > 1 && rushed.length * 2 >= costly.length) {
    lessons.push({
      title: "Slow down when it matters",
      text: `You played ${inWords(rushed.length)} of your ${inWords(costly.length)} costliest moves in ${inWords(QUICK)} seconds or less, with plenty of time left. The biggest was ${nameMove(game, rushed[0].ply)}.`,
      ply: rushed[0].ply,
      weight: rushed.reduce((sum, { lost }) => sum + lost, 0) * 0.8,
    });
  }
  const pressed = costly.filter(
    ({ left }) => left !== undefined && left < start / 10
  );
  if (pressed.length > 1) {
    lessons.push({
      title: "Save time for the end",
      text: `You made ${inWords(pressed.length)} of your ${inWords(costly.length)} costliest moves with less than a tenth of your time left, such as ${nameMove(game, pressed[0].ply)}.`,
      ply: pressed[0].ply,
      weight: pressed.reduce((sum, { lost }) => sum + lost, 0),
    });
  }
  return lessons
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 2)
    .map(({ title, text, ply }) => ({ title, text, ply }));
};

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

const STANDINGS = {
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
    lessons: game.userSide ? findLessons(game, about) : [],
  };
};
