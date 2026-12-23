import type { Color, PieceSymbol, Square } from "chess.js";

const FILES = "abcdefgh";
const ALL: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const LEAPS: [number, number][] = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];
const DIRECTIONS: Record<
  Exclude<PieceSymbol, "p" | "k">,
  { steps: [number, number][]; far: boolean }
> = {
  n: { steps: LEAPS, far: false },
  b: { steps: ALL.slice(4), far: true },
  r: { steps: ALL.slice(0, 4), far: true },
  q: { steps: ALL, far: true },
};

const name = (file: number, rank: number) =>
  file >= 0 && file < 8 && rank >= 0 && rank < 8
    ? (`${FILES[file]}${rank + 1}` as Square)
    : undefined;

/**
 * Where pieces could go after the opponent's next move. That move can open a
 * line or take a piece, so whatever stands in the way doesn't count, and a
 * square with one of your own pieces does: you may want to take back there.
 */
export function getPremoves(fen: string, color: Color): Map<Square, Square[]> {
  const [board, , castling] = fen.split(" ");
  const premoves = new Map<Square, Square[]>();
  board.split("/").forEach((row, y) => {
    const rank = 7 - y;
    const pieces = row.replace(/\d/g, (n) => " ".repeat(Number(n)));
    [...pieces].forEach((letter, file) => {
      if (letter === " ") return;
      const isWhite = letter !== letter.toLowerCase();
      if (isWhite !== (color === "w")) return;
      const type = letter.toLowerCase() as PieceSymbol;
      const targets = reach(type, file, rank, color)
        .concat(type === "k" ? castles(castling, color) : [])
        .filter((square) => square !== undefined);
      if (targets.length) premoves.set(name(file, rank)!, targets);
    });
  });
  return premoves;
}

function reach(type: PieceSymbol, file: number, rank: number, color: Color) {
  if (type === "p") {
    const up = color === "w" ? 1 : -1;
    const atHome = rank === (color === "w" ? 1 : 6);
    return [
      name(file, rank + up),
      atHome ? name(file, rank + 2 * up) : undefined,
      name(file - 1, rank + up),
      name(file + 1, rank + up),
    ];
  }
  if (type === "k") return ALL.map(([dx, dy]) => name(file + dx, rank + dy));

  const { steps, far } = DIRECTIONS[type];
  return steps.flatMap(([dx, dy]) =>
    Array.from({ length: far ? 7 : 1 }, (_, i) =>
      name(file + dx * (i + 1), rank + dy * (i + 1))
    )
  );
}

const castles = (rights: string, color: Color): Square[] => {
  const [king, queen, rank] = color === "w" ? ["K", "Q", 1] : ["k", "q", 8];
  return [
    ...(rights.includes(king as string) ? [`g${rank}` as Square] : []),
    ...(rights.includes(queen as string) ? [`c${rank}` as Square] : []),
  ];
};
