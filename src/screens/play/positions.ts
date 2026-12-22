import { Chess } from "chess.js";
import type { Side } from "@/core";
import type { PlayedMove } from "@/lib/play";
import type { Square } from "@/ui";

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

/** The king that this move put in check. */
export function checkedKing(
  fen: string,
  move: PlayedMove | undefined
): Square | undefined {
  if (!move || !/[+#]$/.test(move.san)) return undefined;
  const king = move.side === "white" ? "k" : "K";
  const rows = fen.split(" ")[0].split("/");
  for (const [i, row] of rows.entries()) {
    const squares = row.replace(/\d/g, (n) => " ".repeat(Number(n)));
    const file = squares.indexOf(king);
    if (file >= 0) return `${"abcdefgh"[file]}${8 - i}` as Square;
  }
  return undefined;
}

const sideName = (side: Side) => (side === "white" ? "White" : "Black");

/** Read aloud: "Board after 11... Ne7, White at the bottom". */
export function boardLabel(move: PlayedMove | undefined, bottom: Side): string {
  const where = move
    ? `Board after ${move.moveNumber}${move.side === "white" ? "." : "..."} ${move.san}`
    : "Board at the start";
  return `${where}, ${sideName(bottom)} at the bottom`;
}
