import { Chess } from "chess.js";
import type { Side } from "@/core";
import type { PlayedMove } from "@/lib/play";

/** The board after each move, so that stepping back never replays the game. */
const boards = new WeakMap<PlayedMove, string>();

export function rememberPosition(move: PlayedMove, fen: string) {
  boards.set(move, fen);
}

/** The position after this many moves. 0 is the start. */
export function positionAt(
  startFen: string,
  moves: readonly PlayedMove[],
  ply: number
): string {
  if (ply === 0) return startFen;
  const known = boards.get(moves[ply - 1]);
  if (known) return known;

  // A resumed game: work out all of them, once.
  const chess = new Chess(startFen);
  for (const move of moves) {
    chess.move({ from: move.from, to: move.to, promotion: move.promotion });
    boards.set(move, chess.fen());
  }
  return boards.get(moves[ply - 1]) ?? startFen;
}

const sideName = (side: Side) => (side === "white" ? "White" : "Black");

/** Read aloud: "Board after 11... Ne7, White at the bottom". */
export function boardLabel(move: PlayedMove | undefined, bottom: Side): string {
  const where = move
    ? `Board after ${move.moveNumber}${move.side === "white" ? "." : "..."} ${move.san}`
    : "Board at the start";
  return `${where}, ${sideName(bottom)} at the bottom`;
}
