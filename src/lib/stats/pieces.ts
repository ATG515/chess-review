import type { PieceSymbol } from "chess.js";

export type MovedPiece =
  "pawn" | "knight" | "bishop" | "rook" | "queen" | "king";

const PIECES: Record<PieceSymbol, MovedPiece> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

export const pieceOf = (symbol: PieceSymbol): MovedPiece => PIECES[symbol];
