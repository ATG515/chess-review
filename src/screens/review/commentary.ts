import { Chess, type Square } from "chess.js";
import type {
  AnalysedPosition,
  EngineLine,
  GameAnalysis,
  MoveQuality,
} from "@/core";
import {
  type AboutGame,
  type Explanation,
  explainLine,
  explainLineStep,
  explainMove,
  explainTry,
  findKeyMoments,
  type GameSummary,
  type GameToExplain,
  getHint,
  type KeyMoment,
  pointsAt,
  summariseGame,
  type TryExplanation,
  wordingKey,
} from "@/lib/explain";

/** The moves of a line that are shown and played through. */
const LINE_LENGTH = 8;

export interface LineOnBoard extends EngineLine {
  /** What the line is for and where it leads. */
  idea: string;
  sans: string[];
  boards: { fen: string; from: Square; to: Square }[];
  /** What its first move does, as arrows on the board after it. */
  points: { from: Square; to: Square }[];
}

/** What there is to say once a move is on the board. */
export interface MoveComment {
  /** About the move just played. Missing at the start of the game. */
  headline?: Explanation;
  /** Why a big moment went the way it did, from the AI. Often missing. */
  detail?: string;
  /** The idea behind the move that was better. With `detail`, or missing. */
  better?: string;
  /** The best lines from here, for whoever moves next. */
  lines: LineOnBoard[];
}

/** A move that someone played on the board, which isn't in the game. */
export interface OwnMove {
  /** The boards before and after it. */
  fens: [string, string];
  uci: string;
  quality: MoveQuality;
  positions: [AnalysedPosition, AnalysedPosition];
}

export interface LineComment {
  idea: Explanation;
  /** One for each move of the line. */
  notes: string[];
}

function playOut(fen: string, line: EngineLine) {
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
const shorten = (analysis: GameAnalysis, base: number): GameAnalysis => ({
  ...analysis,
  positions: analysis.positions.map((position, i) =>
    i === base
      ? {
          lines: position.lines.map((line) => ({
            ...line,
            moves: line.moves.slice(0, LINE_LENGTH),
          })),
        }
      : position
  ),
});

/** An own move, as a game of one move. */
const asGame = (
  { fens, uci, quality, positions }: OwnMove,
  { userSide, analysis }: GameToExplain
): GameToExplain => ({
  fens,
  uciMoves: [uci],
  userSide,
  analysis: {
    ...analysis,
    positions,
    moves: [
      {
        ply: 1,
        side: fens[0].split(" ")[1] === "w" ? "white" : "black",
        quality,
        winChanceBefore: 0,
        winChanceAfter: 0,
      },
    ],
  },
});

export const commentOnMove = (
  game: GameToExplain,
  ply: number
): MoveComment => ({
  headline: ply > 0 ? explainMove(game, ply) : undefined,
  lines: game.analysis.positions[ply].lines
    .filter((line) => line.moves.length)
    .map((line, index) => {
      const why = explainLine(game, ply + 1, index);
      const played = playOut(game.fens[ply], line);
      const points = pointsAt(played.boards[0].fen, line.moves[0], why);
      return { ...played, idea: why.text, points };
    }),
});

/** Adds the AI's words, by `wordingKey`, to the app's own. */
export function addWording(
  comments: Record<number, MoveComment>,
  texts: Record<string, string>
): Record<number, MoveComment> {
  return Object.fromEntries(
    Object.entries(comments).map(([ply, comment]) => [
      ply,
      {
        ...comment,
        detail: texts[wordingKey("why", Number(ply))],
        better: texts[wordingKey("better", Number(ply))],
      },
    ])
  );
}

/** `base` is the number of moves played before the line starts. */
export function commentOnLine(
  game: GameToExplain,
  base: number,
  index: number
): LineComment {
  const short = { ...game, analysis: shorten(game.analysis, base) };
  const { moves } = short.analysis.positions[base].lines[index];
  return {
    idea: explainLine(game, base + 1, index),
    notes: moves.map(
      (_, step) => explainLineStep(short, base + 1, index, step).text
    ),
  };
}

/** Everything that can be asked of the worker, and what it answers. */
export interface Questions {
  line: {
    ask: { base: number; index: number } | { after: OwnMove; index: number };
    answer: LineComment;
  };
  own: { ask: OwnMove; answer: MoveComment };
  summary: { ask: AboutGame; answer: GameSummary };
  moments: { ask: AboutGame; answer: KeyMoment[] };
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
  line: (game, ask) =>
    "after" in ask
      ? commentOnLine(asGame(ask.after, game), 1, ask.index)
      : commentOnLine(game, ask.base, ask.index),
  own: (game, move) => commentOnMove(asGame(move, game), 1),
  summary: (game, about) => summariseGame(game, about),
  moments: (game, about) => findKeyMoments(game, about),
  hint: (game, { ply }) => getHint(game, ply),
  try: (game, { ply, uci, after }) => explainTry(game, ply, uci, after),
};
