import { Chess, Color, Move, PieceSymbol, Square } from "chess.js";
import { PieceOn } from "./types";

const VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export const valueOf = (type: PieceSymbol): number => VALUES[type];

export const other = (color: Color): Color => (color === "w" ? "b" : "w");

export const turnOf = (fen: string): Color => fen.split(" ")[1] as Color;

/**
 * Boards that were read recently. Setting one up is most of the cost of an
 * explanation, and one move asks about the same few boards many times. These
 * are only ever read, never played on.
 */
const boards = new Map<string, Chess>();
const MAX_BOARDS = 100;

const read = (fen: string): Chess => {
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

/** Plays the moves in order, and stops at the first that isn't legal. */
export const playLine = (fen: string, uciMoves: string[]): Move[] => {
  const moves: Move[] = [];
  let current = fen;
  for (const uci of uciMoves) {
    const move = play(current, uci);
    if (!move) break;
    moves.push(move);
    current = move.after;
  }
  return moves;
};

export const isStalemate = (fen: string): boolean => read(fen).isStalemate();

export const isOnlyMove = (fen: string): boolean =>
  read(fen).moves().length === 1;

export const pieceAt = (fen: string, square: Square): PieceOn | undefined => {
  const piece = read(fen).get(square);
  return piece ? { type: piece.type, color: piece.color, square } : undefined;
};

export const piecesOf = (fen: string, color: Color): PieceOn[] =>
  read(fen)
    .board()
    .flat()
    .flatMap((piece) =>
      piece?.color === color
        ? [{ type: piece.type, color: piece.color, square: piece.square }]
        : []
    );

export const kingSquare = (fen: string, color: Color): Square =>
  piecesOf(fen, color).find((piece) => piece.type === "k")!.square;

export const attackers = (fen: string, square: Square, by: Color): Square[] =>
  read(fen).attackers(square, by);

export const attacks = (fen: string, from: Square, target: Square): boolean => {
  const piece = pieceAt(fen, from);
  return !!piece && attackers(fen, target, piece.color).includes(from);
};

/** The same position with this side to move, or undefined if that's illegal. */
const withTurn = (fen: string, color: Color): string | undefined => {
  if (turnOf(fen) === color) return fen;
  const parts = fen.split(" ");
  // Passing is not possible while in check.
  if (read(fen).inCheck()) return undefined;
  parts[1] = color;
  parts[3] = "-";
  return parts.join(" ");
};

/** Takes with one piece, turning a pawn on the last rank into a queen. */
const take = (fen: string, from: Square, to: Square): Move | undefined => {
  const isPawn = read(fen).get(from)?.type === "p";
  const promotes = isPawn && (to[1] === "8" || to[1] === "1");
  return play(fen, `${from}${to}${promotes ? "q" : ""}`);
};

const exchange = (fen: string, square: Square): number => {
  if (!read(fen).get(square)) return 0;
  const cheapestFirst = attackers(fen, square, turnOf(fen))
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

/** Material in pawns, seen from one side. */
export const material = (fen: string, color: Color): number =>
  [...fen.split(" ")[0]].reduce((total, letter) => {
    const type = letter.toLowerCase();
    if (type === "k" || !(type in VALUES)) return total;
    const isWhite = letter !== type;
    const value = VALUES[type as PieceSymbol];
    return isWhite === (color === "w") ? total + value : total - value;
  }, 0);

const LINE_HORIZON = 8;

/**
 * How much material a side has won once the captures at the start of a line
 * are over. Looks at most eight half moves ahead, and only counts positions
 * where nobody is about to take back.
 */
export const materialWonInLine = (
  fen: string,
  uciMoves: string[],
  color: Color
): number => {
  const start = material(fen, color);
  const moves = playLine(fen, uciMoves).slice(0, LINE_HORIZON + 1);
  let settled = 0;

  moves.slice(0, LINE_HORIZON).forEach((move, i) => {
    const next = moves[i + 1];
    const quiet = next
      ? !next.captured && !next.promotion
      : !gainFromTaking(move.after, move.to, turnOf(move.after));
    if (quiet) settled = material(move.after, color) - start;
  });

  return settled;
};

/**
 * What a side has won or lost once a line is over: the name of the piece when
 * that is all that changed hands, or "material" for a mix.
 */
export const balanceOfLine = (
  fen: string,
  uciMoves: string[],
  color: Color
): { wins?: PieceSymbol | "material"; loses?: PieceSymbol | "material" } => {
  const won = materialWonInLine(fen, uciMoves, color);
  if (Math.abs(won) < 2) return {};
  const side = won > 0 ? color : other(color);

  const taken: PieceSymbol[] = [];
  for (const move of playLine(fen, uciMoves).slice(0, LINE_HORIZON)) {
    if (move.promotion)
      return won > 0 ? { wins: "material" } : { loses: "material" };
    if (!move.captured) continue;
    if (move.color === side) taken.push(move.captured);
    else {
      // Equal pieces cancel out.
      const same = taken.indexOf(move.captured);
      if (same >= 0) taken.splice(same, 1);
      else return won > 0 ? { wins: "material" } : { loses: "material" };
    }
  }
  const [piece] = taken;
  const what =
    taken.length === 1 && VALUES[piece] === Math.abs(won) ? piece : "material";
  return won > 0 ? { wins: what } : { loses: what };
};

/** How many squares the piece here could go to if it were its turn. */
export const reachOf = (fen: string, square: Square): number => {
  const piece = pieceAt(fen, square);
  const position = piece && withTurn(fen, piece.color);
  if (!position) return 0;
  return read(position).moves({ square, verbose: true }).length;
};

/** Enemy pieces that the piece on this square attacks and can win. */
export const winnableTargets = (fen: string, from: Square): PieceOn[] => {
  const piece = pieceAt(fen, from);
  if (!piece) return [];

  return piecesOf(fen, other(piece.color)).filter((target) => {
    if (!attacks(fen, from, target.square)) return false;
    if (target.type === "k") return true;
    const position = withTurn(fen, piece.color);
    if (!position) {
      // The enemy king is in check, so it's their move. Compare values only.
      return (
        VALUES[target.type] > VALUES[piece.type] ||
        !attackers(fen, target.square, target.color).length
      );
    }
    const capture = take(position, from, target.square);
    if (!capture) return false;
    return VALUES[target.type] > exchange(capture.after, target.square);
  });
};

/** Two pieces, not pawns, that one piece attacks at once and could win. */
export const forkBy = (
  fen: string,
  from: Square
): [PieceOn, PieceOn] | undefined => {
  const by = pieceAt(fen, from);
  if (!by) return undefined;
  // A forking piece that can simply be taken forks nothing.
  if (gainFromTaking(fen, from, other(by.color)) !== 0) return undefined;

  const [first, second] = winnableTargets(fen, from)
    .filter((target) => target.type !== "p")
    .sort((a, b) => VALUES[b.type] - VALUES[a.type]);
  return first && second ? [first, second] : undefined;
};

/** True if a piece is attacked and loses material wherever it goes. */
export const isTrapped = (fen: string, piece: PieceOn): boolean => {
  if (piece.type === "k" || piece.type === "p") return false;
  if (turnOf(fen) !== piece.color) return false;
  const enemy = other(piece.color);
  if (!gainFromTaking(fen, piece.square, enemy)) return false;

  return read(fen)
    .moves({ square: piece.square, verbose: true })
    .every((move) => {
      const regained = move.captured ? VALUES[move.captured] : 0;
      const lost = gainFromTaking(move.after, move.to, enemy) ?? 0;
      return lost - regained >= 1;
    });
};

const fileOf = (square: Square) => square.charCodeAt(0) - 97;
const rankOf = (square: Square) => Number(square[1]) - 1;

/** The enemy piece that a slider pins to a more valuable one behind it. */
export const pinBy = (
  fen: string,
  from: Square
): { piece: PieceOn; to: PieceOn } | undefined => {
  const pinner = pieceAt(fen, from);
  if (!pinner || !["b", "r", "q"].includes(pinner.type)) return undefined;

  const board = read(fen);
  for (const df of [-1, 0, 1]) {
    for (const dr of [-1, 0, 1]) {
      const straight = df === 0 || dr === 0;
      if (df === 0 && dr === 0) continue;
      if (pinner.type === "r" && !straight) continue;
      if (pinner.type === "b" && straight) continue;

      const met: PieceOn[] = [];
      let file = fileOf(from) + df;
      let rank = rankOf(from) + dr;
      while (file >= 0 && file < 8 && rank >= 0 && rank < 8) {
        const square = `${String.fromCharCode(97 + file)}${rank + 1}` as Square;
        const piece = board.get(square);
        if (piece) met.push({ type: piece.type, color: piece.color, square });
        if (met.length === 2) break;
        file += df;
        rank += dr;
      }

      const [front, back] = met;
      if (!front || !back) continue;
      if (front.color === pinner.color || back.color === pinner.color) continue;
      if (front.type === "p" || front.type === "k") continue;
      if (back.type !== "k" && back.type !== "q") continue;
      if (VALUES[back.type] <= VALUES[front.type]) continue;
      if (back.type === "q" && VALUES[pinner.type] >= VALUES.q) continue;
      return { piece: front, to: back };
    }
  }
  return undefined;
};

/** The squares of the pawns still standing in front of a castled king. */
export const kingCover = (fen: string, color: Color): Square[] => {
  const king = kingSquare(fen, color);
  const home = color === "w" ? 0 : 7;
  const file = fileOf(king);
  if (rankOf(king) !== home || (file > 2 && file < 6)) return [];

  const step = color === "w" ? 1 : -1;
  return piecesOf(fen, color)
    .filter(
      ({ type, square }) =>
        type === "p" &&
        Math.abs(fileOf(square) - file) <= 1 &&
        [home + step, home + 2 * step].includes(rankOf(square))
    )
    .map(({ square }) => square);
};

export const isPassedPawn = (fen: string, pawn: PieceOn): boolean => {
  const ahead = pawn.color === "w" ? 1 : -1;
  return !piecesOf(fen, other(pawn.color)).some(
    ({ type, square }) =>
      type === "p" &&
      Math.abs(fileOf(square) - fileOf(pawn.square)) <= 1 &&
      (rankOf(square) - rankOf(pawn.square)) * ahead > 0
  );
};

export const isOpenFile = (fen: string, square: Square): boolean =>
  !["w" as const, "b" as const].some((color) =>
    piecesOf(fen, color).some(
      (piece) => piece.type === "p" && fileOf(piece.square) === fileOf(square)
    )
  );

export const canCastle = (fen: string, color: Color): boolean => {
  const rights = read(fen).getCastlingRights(color);
  return rights.k || rights.q;
};
