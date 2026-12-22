import { Chess, type PieceSymbol } from "chess.js";
import type { GameAnalysis, GameRecord, MoveQuality, Side } from "@/core";
import { analyseGame, replay } from "@/lib/engine/analyseGame";
import type { UciEngine } from "@/lib/engine/uciEngine";
import {
  explainLine,
  explainTry,
  type Explanation,
  type GameToExplain,
  getHint,
} from "@/lib/explain";
import type { MoveToPractise } from "@/lib/stats";
import type { BoardMove, Square } from "@/ui";

/** One mistake from the player's own games, ready to try again. */
export interface PracticeMove {
  id: string;
  game: GameRecord;
  analysis: GameAnalysis;
  toExplain: GameToExplain;
  ply: number;
  side: Side;
  opponent: { name: string; rating?: number };
  you: { rating?: number };
  /** The board before the mistake, and the opponent's move that led to it. */
  fen: string;
  before?: { from: Square; to: Square };
  legalMoves: ReadonlyMap<Square, readonly Square[]>;
  played: { uci: string; san: string };
  best: { uci: string; san: string; fen: string };
}

/** What the board and the words show for a move that was tried or shown. */
export interface Answer {
  fen: string;
  uci: string;
  san: string;
  found: boolean;
  quality?: MoveQuality;
  text: string;
  arrows: { from: Square; to: Square; kind: "best" | "threat" }[];
}

const THEY = { opponentAsThey: true };

const PROMOTION: Record<NonNullable<BoardMove["promotion"]>, PieceSymbol> = {
  queen: "q",
  rook: "r",
  bishop: "b",
  knight: "n",
};

export const toUci = ({ from, to, promotion }: BoardMove): string =>
  `${from}${to}${promotion ? PROMOTION[promotion] : ""}`;

export const squaresOf = (uci: string) => ({
  from: uci.slice(0, 2) as Square,
  to: uci.slice(2, 4) as Square,
});

const play = (fen: string, uci: string) => {
  const chess = new Chess(fen);
  const { san } = chess.move(uci);
  return { fen: chess.fen(), san };
};

const legalMovesFrom = (fen: string) => {
  const moves = new Map<Square, Square[]>();
  for (const { from, to } of new Chess(fen).moves({ verbose: true })) {
    const known = moves.get(from) ?? [];
    // A pawn that can become four pieces still goes to one square.
    if (!known.includes(to)) moves.set(from, [...known, to]);
  }
  return moves;
};

/** Undefined when the check doesn't fit the game, so there is no best move. */
export const toPracticeMove = (
  { game, ply, move }: MoveToPractise,
  analysis: GameAnalysis
): PracticeMove | undefined => {
  const boards = replay(game);
  const fen = boards.fens[ply - 1];
  const played = boards.uciMoves[ply - 1];
  const best = analysis.positions[ply - 1]?.lines[0]?.moves[0];
  if (!fen || !played || !best || best === played) return undefined;

  const side = game.userSide ?? "white";
  const opponent = side === "white" ? game.black : game.white;
  const previous = boards.uciMoves[ply - 2];
  return {
    id: `${game.id} ${ply}`,
    game,
    analysis,
    toExplain: { ...boards, analysis, userSide: side },
    ply,
    side,
    opponent: { name: opponent.name, rating: opponent.rating },
    you: { rating: game[side].rating },
    fen,
    before: previous ? squaresOf(previous) : undefined,
    legalMoves: legalMovesFrom(fen),
    played: { uci: played, san: move },
    best: { uci: best, ...play(fen, best) },
  };
};

export const hintFor = ({ toExplain, ply }: PracticeMove) =>
  getHint(toExplain, ply, THEY);

/** The best move with the reason for it, found or shown. */
export const bestAnswer = (move: PracticeMove, found: boolean): Answer => {
  const why = explainLine(move.toExplain, move.ply, 0, THEY);
  return {
    ...move.best,
    found,
    quality: "best",
    text: why.text,
    arrows: pointAt(move.best, why),
  };
};

/** Arrows from the piece that does the work to what the reason is about. */
const pointAt = (
  { fen, uci }: Pick<Answer, "fen" | "uci">,
  { reason, squares }: Explanation
): Answer["arrows"] => {
  const { to } = squaresOf(uci);
  const from = reason.kind === "keepsGuard" ? reason.guard.square : to;
  const chess = new Chess(fen);
  const color = chess.get(from)?.color;
  return squares
    .filter((square) => chess.attackers(square, color).includes(from))
    .map((square) => ({ from, to: square, kind: "best" }));
};

/**
 * Judges a tried move. The best move and the mistake itself are known from
 * the game's check. Any other move takes the engine about a second.
 */
export const judge = async (
  move: PracticeMove,
  uci: string,
  getEngine: () => Promise<UciEngine>
): Promise<Answer> => {
  if (uci === move.best.uci) return bestAnswer(move, true);

  const { analysis, toExplain, ply, fen } = move;
  const tried = play(fen, uci);
  let after = analysis.positions[ply];
  let quality = analysis.moves[ply - 1]?.quality;
  if (uci !== move.played.uci) {
    const result = await analyseGame(
      await getEngine(),
      { ...move.game, startFen: fen, moves: [tried.san] },
      // The same as the game's own check, so the numbers can be compared.
      { preset: analysis.preset }
    );
    after = result.positions[1];
    quality = result.moves[0].quality;
  }

  const why = explainTry(toExplain, ply, uci, after, THEY);
  const { found, text } = why;
  const reply = after.lines[0]?.moves[0];
  return {
    ...tried,
    uci,
    found,
    quality,
    text,
    arrows: found
      ? pointAt({ ...tried, uci }, why)
      : reply
        ? [{ ...squaresOf(reply), kind: "threat" }]
        : [],
  };
};
