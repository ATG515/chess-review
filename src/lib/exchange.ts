import {
  Chess,
  type Color,
  type Move,
  type PieceSymbol,
  type Square,
} from "chess.js";

const VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export const valueOf = (type: PieceSymbol): number => VALUES[type];

export const turnOf = (fen: string): Color => fen.split(" ")[1] as Color;

/**
 * Boards that were read recently. Setting one up is most of the cost of an
 * explanation, and one move asks about the same few boards many times. These
 * are only ever read, never played on.
 */
const boards = new Map<string, Chess>();
const MAX_BOARDS = 100;

export const read = (fen: string): Chess => {
  const known = boards.get(fen);
  if (known) return known;
  if (boards.size >= MAX_BOARDS) boards.clear();
  const board = new Chess(fen);
  boards.set(fen, board);
  return board;
};

export const play = (fen: string, uci: string): Move | undefined => {
  try {
    return new Chess(fen).move(uci);
  } catch {
    return undefined;
  }
};

/** The same position with this side to move, or undefined if that's illegal. */
export const withTurn = (fen: string, color: Color): string | undefined => {
  if (turnOf(fen) === color) return fen;
  const parts = fen.split(" ");
  // Passing is not possible while in check.
  if (read(fen).inCheck()) return undefined;
  parts[1] = color;
  parts[3] = "-";
  return parts.join(" ");
};

/** Takes with one piece, turning a pawn on the last rank into a queen. */
export const take = (
  fen: string,
  from: Square,
  to: Square
): Move | undefined => {
  const isPawn = read(fen).get(from)?.type === "p";
  const promotes = isPawn && (to[1] === "8" || to[1] === "1");
  return play(fen, `${from}${to}${promotes ? "q" : ""}`);
};

/** What the side to move wins by taking on a square. See `gainFromTaking`. */
export const exchange = (fen: string, square: Square): number => {
  if (!read(fen).get(square)) return 0;
  const cheapestFirst = read(fen)
    .attackers(square, turnOf(fen))
    .map((from) => ({ from, value: VALUES[read(fen).get(from)!.type] }))
    .sort((a, b) => a.value - b.value);

  for (const { from } of cheapestFirst) {
    const capture = take(fen, from, square);
    // Pinned pieces attack a square without being able to go there.
    if (!capture?.captured) continue;
    const promoted = capture.promotion ? VALUES[capture.promotion] - 1 : 0;
    const gain = VALUES[capture.captured] + promoted;
    return Math.max(0, gain - exchange(capture.after, square));
  }
  return 0;
};

/**
 * What a side wins by starting to take on a square, in pawns, if both sides
 * then only take back when it pays. Undefined when the side can't be to move.
 */
export const gainFromTaking = (
  fen: string,
  square: Square,
  by: Color
): number | undefined => {
  const position = withTurn(fen, by);
  return position === undefined ? undefined : exchange(position, square);
};
