import type { Side } from "@/core";
import { parseFen } from "../board/position";
import type { PieceRole } from "../piece/Piece";

export interface Captured {
  /** What this side has taken, cheapest first. */
  pieces: PieceRole[];
  /** Points ahead. 0 for the side that isn't. */
  ahead: number;
}

const START: [PieceRole, count: number, points: number][] = [
  ["pawn", 8, 1],
  ["knight", 2, 3],
  ["bishop", 2, 3],
  ["rook", 2, 5],
  ["queen", 1, 9],
];

/** Worked out from the board alone, so it is right at any move. */
export function capturedBy(fen: string, side: Side): Captured {
  const board = parseFen(fen);
  const count = (color: Side, type: PieceRole) =>
    board.filter((piece) => piece.color === color && piece.type === type)
      .length;
  const opponent = side === "white" ? "black" : "white";

  // A promoted pawn has left the board without being taken.
  const promoted = START.slice(1).reduce(
    (sum, [type, start]) => sum + Math.max(count(opponent, type) - start, 0),
    0
  );
  return {
    pieces: START.flatMap(([type, start]) => {
      const missing =
        start - count(opponent, type) - (type === "pawn" ? promoted : 0);
      return Array<PieceRole>(Math.max(missing, 0)).fill(type);
    }),
    ahead: Math.max(
      START.reduce(
        (sum, [type, , points]) =>
          sum + points * (count(side, type) - count(opponent, type)),
        0
      ),
      0
    ),
  };
}
