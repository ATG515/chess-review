import { Chess } from "chess.js";
import type { AnalysedMove, AnalysedPosition, MoveQuality, Side } from "@/core";
import type { Words } from "@/lib/learn";
import {
  explainLineStep,
  explainMove,
  type GameToExplain,
} from "@/lib/explain";
import type { MoveChoice } from "@/ui";
import { labelOf, nameOf, otherSide, sideAt } from "./course";

/** A move that isn't in the course, as the engine saw it. */
export interface JudgedMove {
  before: AnalysedPosition;
  after: AnalysedPosition;
  quality: MoveQuality;
}

export interface OffLineWords {
  say: Words;
  quality: MoveQuality;
  isMistake: boolean;
  /** The best moves from here, best first. */
  choices: MoveChoice[];
  /** What the sentence is about. */
  squares: string[];
}

const MISTAKES: MoveQuality[] = ["inaccuracy", "mistake", "blunder"];

const headline = (
  quality: MoveQuality,
  mover: Side,
  isPlayer: boolean
): Pick<Words, "first" | "second"> => {
  const name = nameOf(mover);
  if (!isPlayer) {
    return MISTAKES.includes(quality)
      ? { first: `${name} slips,`, second: "so take your chance." }
      : { first: `${name} leaves the line,`, second: "and that’s fine." };
  }
  switch (quality) {
    case "inaccuracy":
      return {
        first: "It works, but",
        second: `${nameOf(otherSide(mover))} has it easier.`,
      };
    case "mistake":
      return { first: "This one", second: "costs you." };
    case "blunder":
      return { first: "This one", second: "costs a lot." };
    case "good":
      return { first: "Not the main line,", second: "but playable." };
    default:
      return { first: "Off the line,", second: "and still fine." };
  }
};

const withoutStop = (text: string) => text.replace(/\.$/, "");

/** A few boards, in the form that the explanations need. */
const gameOf = (
  fens: string[],
  uciMoves: string[],
  userSide: Side,
  positions: AnalysedPosition[],
  moves: AnalysedMove[] = []
): GameToExplain => ({
  fens,
  uciMoves,
  userSide,
  analysis: {
    gameId: "pgn:opening",
    preset: "standard",
    version: 0,
    analysedAt: "",
    accuracy: { white: 0, black: 0 },
    positions,
    moves,
  },
});

/** The idea of one move, without the engine: "Develops the knight". */
export function reasonFor(fen: string, san: string, player: Side): string {
  const { lan } = new Chess(fen).move(san);
  const line = { moves: [lan], depth: 0, whiteWinChance: 50, cp: 0 };
  const { text } = explainLineStep(
    gameOf([fen], [], player, [{ lines: [line] }]),
    1,
    0,
    0
  );
  return withoutStop(text);
}

/** Puts what the engine found about one move into words. */
export function explainOffLine(
  { fens, uci, index }: { fens: [string, string]; uci: string; index: number },
  { before, after, quality }: JudgedMove,
  player: Side
): OffLineWords {
  const mover = sideAt(index);
  const game = gameOf(
    fens,
    [uci],
    player,
    [before, after],
    [{ ply: 1, side: mover, quality, winChanceBefore: 0, winChanceAfter: 0 }]
  );
  const why = explainMove(game, 1);
  const choices = after.lines.flatMap(({ moves }, line): MoveChoice[] => {
    if (!moves.length) return [];
    const { san } = new Chess(fens[1]).move(moves[0]);
    return [
      {
        san,
        label: labelOf(index + 1, san),
        why: withoutStop(explainLineStep(game, 2, line, 0).text),
        tag: line === 0 ? "Best" : undefined,
      },
    ];
  });
  return {
    say: { ...headline(quality, mover, mover === player), text: why.text },
    quality,
    isMistake: MISTAKES.includes(quality),
    choices,
    squares: why.squares,
  };
}
