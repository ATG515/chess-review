import type { Side } from "@/core";
import type { PieceRole } from "../piece/Piece";

export type Square = `${"a" | "b" | "c" | "d" | "e" | "f" | "g" | "h"}${
  1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

export interface BoardPiece {
  /** Stays the same while a piece moves, so it slides instead of jumping. */
  id: number;
  color: Side;
  type: PieceRole;
  square: Square;
}

const FILES = "abcdefgh";
const ROLES: Record<string, PieceRole> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

export const SQUARES: Square[] = [8, 7, 6, 5, 4, 3, 2, 1].flatMap((rank) =>
  [...FILES].map((file) => `${file}${rank}` as Square)
);

/** Column and row on screen, from the top left, for the side at the bottom. */
export function toXY(square: Square, orientation: Side): [number, number] {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]) - 1;
  return orientation === "white" ? [file, 7 - rank] : [7 - file, rank];
}

export function fromXY(
  x: number,
  y: number,
  orientation: Side
): Square | undefined {
  if (x < 0 || y < 0 || x > 7 || y > 7) return undefined;
  const file = orientation === "white" ? x : 7 - x;
  const rank = orientation === "white" ? 8 - y : y + 1;
  return `${FILES[file]}${rank}` as Square;
}

export function parseFen(fen: string): Omit<BoardPiece, "id">[] {
  const pieces: Omit<BoardPiece, "id">[] = [];
  fen
    .split(" ")[0]
    .split("/")
    .forEach((row, rowIndex) => {
      let file = 0;
      for (const char of row) {
        if (/\d/.test(char)) {
          file += Number(char);
          continue;
        }
        pieces.push({
          color: char === char.toLowerCase() ? "black" : "white",
          type: ROLES[char.toLowerCase()],
          square: `${FILES[file]}${8 - rowIndex}` as Square,
        });
        file += 1;
      }
    });
  return pieces;
}

const distance = (a: Square, b: Square) =>
  Math.hypot(
    FILES.indexOf(a[0]) - FILES.indexOf(b[0]),
    Number(a[1]) - Number(b[1])
  );

/**
 * Works out which piece on the old board is which on the new one. A piece that
 * hasn't moved keeps its id. The rest are paired with the nearest new square
 * for the same kind of piece. What is left was taken, or has just appeared.
 */
export function nextPieces(
  previous: BoardPiece[],
  fen: string,
  newId: () => number
): { pieces: BoardPiece[]; taken: BoardPiece[] } {
  const target = parseFen(fen);
  const waiting = new Map(previous.map((piece) => [piece.square, piece]));
  const pieces: BoardPiece[] = [];
  const arrived: typeof target = [];

  for (const piece of target) {
    const same = waiting.get(piece.square);
    if (same && same.color === piece.color && same.type === piece.type) {
      pieces.push(same);
      waiting.delete(piece.square);
    } else {
      arrived.push(piece);
    }
  }

  const pairs = arrived
    .flatMap((to) =>
      [...waiting.values()]
        .filter((from) => from.color === to.color && from.type === to.type)
        .map((from) => ({ from, to, length: distance(from.square, to.square) }))
    )
    .sort((a, b) => a.length - b.length);
  const placed = new Set<(typeof arrived)[number]>();
  for (const { from, to } of pairs) {
    if (placed.has(to) || !waiting.has(from.square)) continue;
    placed.add(to);
    waiting.delete(from.square);
    pieces.push({ ...from, square: to.square });
  }
  for (const to of arrived) {
    if (!placed.has(to)) pieces.push({ ...to, id: newId() });
  }

  // In a fixed order, so the browser never has to move the elements around.
  pieces.sort((a, b) => a.id - b.id);
  return { pieces, taken: [...waiting.values()] };
}
