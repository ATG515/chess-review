import { Chess } from "chess.js";
import type { Square } from "./position";

export interface AttackedKing {
  square: Square;
  by: "check" | "checkmate";
}

/** The king that is in check or checkmate. Only the side to move can be. */
export function attackedKing(fen: string): AttackedKing | undefined {
  try {
    const chess = new Chess(fen, { skipValidation: true });
    if (!chess.isCheck()) return undefined;
    const [square] = chess.findPiece({ type: "k", color: chess.turn() });
    return { square, by: chess.isCheckmate() ? "checkmate" : "check" };
  } catch {
    // A position that can't be read still has pieces to show.
    return undefined;
  }
}
