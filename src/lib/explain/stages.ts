import { chancesOf, nameMove, standingAt } from "./summary";
import type { GameToExplain } from "./types";

export type StageVerdict = "perfect" | "well" | "slips" | "costly";

/** How the player did in one stretch of a game. */
export interface StageReview {
  /** Missing when nobody is "you", or when the player had no move in it. */
  verdict?: StageVerdict;
  /** One to three sentences. */
  text: string;
  /** The player's move that cost the most, if one cost enough to matter. */
  worstPly?: number;
}

/** Win chance given away, in points, before a move is worth naming. */
const WORTH_NAMING = 10;

/** Reviews the moves from `first` to `last`, both counted from 1. */
export const reviewStage = (
  game: GameToExplain,
  first: number,
  last: number
): StageReview => {
  const { analysis, userSide } = game;
  const before = standingAt(game, first - 1);
  const after = standingAt(game, last);
  const who = userSide ? "You" : "White";
  const sentences: string[] = [];

  const inStage = analysis.moves.filter(
    ({ ply }) => ply >= first && ply <= last
  );
  const lastBook = inStage.filter(({ quality }) => quality === "book").at(-1);
  if (first === 1 && lastBook) {
    const number = game.fens[lastBook.ply - 1].split(" ")[5];
    sentences.push(`The moves followed known openings up to move ${number}.`);
  }

  const isOver = last === game.uciMoves.length;
  if (first === 1) {
    const end = isOver ? "finished" : "came out of it";
    sentences.push(`${who} ${end} ${after}.`);
  } else if (before === after) {
    const chances = chancesOf(game).slice(first - 1, last + 1);
    const swing = Math.max(...chances) - Math.min(...chances);
    sentences.push(
      swing < 30
        ? `${who} stayed ${after} throughout.`
        : `${who} went in ${before} and, after some swings, ${isOver ? "finished" : "came out"} ${after}.`
    );
  } else {
    sentences.push(
      `${who} went in ${before} and ${isOver ? "finished" : "came out"} ${after}.`
    );
  }
  if (!userSide) return { text: sentences.join(" ") };

  const mine = inStage.filter(({ side }) => side === userSide);
  if (!mine.length) return { text: sentences.join(" ") };

  const count = (...kinds: string[]) =>
    mine.filter(({ quality }) => kinds.includes(quality)).length;
  const verdict: StageVerdict = count("blunder")
    ? "costly"
    : count("mistake") || count("inaccuracy") > 1
      ? "slips"
      : count("inaccuracy", "good", "excellent")
        ? "well"
        : "perfect";

  const [worst] = mine
    .map((move) => ({
      ply: move.ply,
      lost: move.winChanceBefore - move.winChanceAfter,
    }))
    .sort((a, b) => b.lost - a.lost);
  const worstPly = worst.lost >= WORTH_NAMING ? worst.ply : undefined;
  if (verdict === "perfect") {
    sentences.push("The engine had nothing better on any of your moves.");
  } else if (worstPly) {
    sentences.push(`Your costliest move was ${nameMove(game, worstPly)}.`);
  }
  return { verdict, text: sentences.join(" "), worstPly };
};
