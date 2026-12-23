import type { Chess, Square } from "chess.js";

/**
 * Reads the squares from the moves' names. Asking chess.js for detailed moves
 * is simpler, but takes over 4 ms on a laptop, too long during an animation.
 */
export const getLegalMoves = (chess: Chess): Map<Square, Square[]> => {
  const targets = new Map<Square, Square[]>();
  for (const piece of chess.board().flat()) {
    if (piece?.color !== chess.turn()) continue;

    const squares = chess
      .moves({ square: piece.square })
      .map((san) => getTarget(san, piece.square));
    // A promotion is listed once for each piece it can become.
    if (squares.length) targets.set(piece.square, [...new Set(squares)]);
  }
  return targets;
};

const getTarget = (san: string, from: Square): Square => {
  const row = from[1];
  if (san.startsWith("O-O-O")) return `c${row}` as Square;
  if (san.startsWith("O-O")) return `g${row}` as Square;
  return san.match(/[a-h][1-8](?=(=[QRBN])?[+#]?$)/)![0] as Square;
};
