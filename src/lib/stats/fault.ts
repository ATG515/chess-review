import type { EngineLine } from "@/core";
import { Chess } from "chess.js";
import { type BlunderCause, getBlunderCause } from "./blunderCause";
import { type MovedPiece, pieceOf } from "./pieces";

/** What was wrong with a move, and how the opponent can use it. */
export interface Fault {
  cause: BlunderCause;
  /** The engine's best answer. Missing when the move ended the game. */
  reply?: {
    from: string;
    to: string;
    piece: MovedPiece;
    isCheck: boolean;
    takes?: {
      piece: MovedPiece;
      /**
       * "moved" is the piece the player just moved. "attacked" could already
       * be taken before the move. "opened" couldn't.
       */
      was: "moved" | "attacked" | "opened";
    };
  };
}

export const readFault = (
  fenBefore: string,
  fenAfter: string,
  playedTo: string,
  bestLine: EngineLine | undefined,
  replyLine: EngineLine | undefined
): Fault => ({
  cause: getBlunderCause(fenBefore, fenAfter, bestLine, replyLine),
  reply: readReply(fenBefore, fenAfter, playedTo, replyLine?.moves[0]),
});

const readReply = (
  fenBefore: string,
  fenAfter: string,
  playedTo: string,
  uci: string | undefined
): Fault["reply"] => {
  if (!uci) return undefined;
  const board = new Chess(fenAfter);
  try {
    const { from, to, color, piece, captured } = board.move(uci);
    const wasAttacked = () => new Chess(fenBefore).isAttacked(to, color);
    return {
      from,
      to,
      piece: pieceOf(piece),
      isCheck: board.inCheck(),
      takes: captured && {
        piece: pieceOf(captured),
        was: to === playedTo ? "moved" : wasAttacked() ? "attacked" : "opened",
      },
    };
  } catch {
    return undefined;
  }
};
