import { Chess, type Square } from "chess.js";
import type { AnalysedPosition, EngineLine, GameAnalysis } from "@/core";
import {
  type Explanation,
  explainLine,
  explainLineStep,
  explainMove,
  explainTry,
  type GameToExplain,
  getHint,
  type TryExplanation,
} from "@/lib/explain";

/** The moves of a line that are shown and played through. */
const LINE_LENGTH = 8;

export interface LineOnBoard extends EngineLine {
  sans: string[];
  boards: { fen: string; from: Square; to: Square }[];
}

/** What there is to say about one move of the game. */
export interface MoveComment {
  headline: Explanation;
  /** The best lines in its place. */
  lines: LineOnBoard[];
}

export interface LineComment {
  idea: Explanation;
  /** One for each move of the line. */
  notes: string[];
}

function playOut(fen: string, line: EngineLine): LineOnBoard {
  const chess = new Chess(fen);
  const sans: string[] = [];
  const boards: LineOnBoard["boards"] = [];
  for (const uci of line.moves.slice(0, LINE_LENGTH)) {
    const { san, from, to } = chess.move(uci);
    sans.push(san);
    boards.push({ fen: chess.fen(), from, to });
  }
  return { ...line, sans, boards };
}

/** Cut to the length we show, so that the last note is about the last move. */
const shorten = (analysis: GameAnalysis, ply: number): GameAnalysis => ({
  ...analysis,
  positions: analysis.positions.map((position, i) =>
    i === ply - 1
      ? {
          lines: position.lines.map((line) => ({
            ...line,
            moves: line.moves.slice(0, LINE_LENGTH),
          })),
        }
      : position
  ),
});

export const commentOnMove = (
  game: GameToExplain,
  ply: number
): MoveComment => ({
  headline: explainMove(game, ply),
  lines: game.analysis.positions[ply - 1].lines
    .filter((line) => line.moves.length)
    .map((line) => playOut(game.fens[ply - 1], line)),
});

export function commentOnLine(
  game: GameToExplain,
  ply: number,
  index: number
): LineComment {
  const short = { ...game, analysis: shorten(game.analysis, ply) };
  const { moves } = short.analysis.positions[ply - 1].lines[index];
  return {
    idea: explainLine(game, ply, index),
    notes: moves.map(
      (_, step) => explainLineStep(short, ply, index, step).text
    ),
  };
}

/** Everything that can be asked of the worker, and what it answers. */
export interface Questions {
  line: { ask: { ply: number; index: number }; answer: LineComment };
  hint: { ask: { ply: number }; answer: Explanation };
  try: {
    ask: { ply: number; uci: string; after: AnalysedPosition };
    answer: TryExplanation;
  };
}

export const ANSWERS: {
  [K in keyof Questions]: (
    game: GameToExplain,
    ask: Questions[K]["ask"]
  ) => Questions[K]["answer"];
} = {
  line: (game, { ply, index }) => commentOnLine(game, ply, index),
  hint: (game, { ply }) => getHint(game, ply),
  try: (game, { ply, uci, after }) => explainTry(game, ply, uci, after),
};
