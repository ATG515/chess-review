import { Chess, type Color, type Square } from "chess.js";
import { exchange, read, valueOf } from "@/lib/exchange";

/** What a side has more than the other, in pawns. */
const balanceOf = (fen: string, side: Color): number =>
  read(fen)
    .board()
    .flat()
    .reduce((sum, piece) => {
      if (!piece || piece.type === "k") return sum;
      return sum + valueOf(piece.type) * (piece.color === side ? 1 : -1);
    }, 0);

/** The balance once a line has been played, and its last trade finished. */
const balanceAfter = (fen: string, line: string[], side: Color): number => {
  const board = new Chess(fen);
  let taken: Square | undefined;
  for (const uci of line) {
    try {
      const move = board.move(uci);
      taken = move.captured ? move.to : undefined;
    } catch {
      break;
    }
  }
  const end = board.fen();
  const open = taken ? exchange(end, taken) : 0;
  return balanceOf(end, side) + (board.turn() === side ? open : -open);
};

/** Far enough for a tactic to work, and not for the game to be another. */
const LONGEST_TACTIC = 8;

/** What a line wins for the side to move, in pawns, once it has worked. */
export const getMaterialWon = (fen: string, line: string[]): number => {
  const side = new Chess(fen).turn();
  return (
    balanceAfter(fen, line.slice(0, LONGEST_TACTIC), side) -
    balanceOf(fen, side)
  );
};

/**
 * What a move loses, in pawns, when both sides go on as the engine says.
 * Something that could have been won isn't lost: the mover never had it. A
 * piece that was taken a moment ago and could be taken back is.
 */
export const getMaterialLost = ({
  fen,
  move,
  bestLine,
  answer,
  earlier,
}: {
  fen: string;
  move: string;
  /** What the engine would have played from here. */
  bestLine: string[];
  /** How it goes on after the move. */
  answer: string[];
  /** The board at the mover's turn before this one. */
  earlier?: string;
}): number => {
  const side = new Chess(fen).turn();
  const had = Math.max(
    balanceOf(fen, side),
    earlier ? balanceOf(earlier, side) : -Infinity
  );
  const kept = Math.min(had, balanceAfter(fen, bestLine, side));
  return kept - balanceAfter(fen, [move, ...answer], side);
};
