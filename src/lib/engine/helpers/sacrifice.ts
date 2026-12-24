import { Chess, type Color, type Square } from "chess.js";
import { gainFromTaking, valueOf } from "@/lib/exchange";

/** Giving up less than this is a trade, not a sacrifice. */
const REAL_LOSS = 2;
const MINOR_PIECE = 3;

/**
 * Whether a move lets the opponent win a piece, not counting what the mover
 * takes for it at once. It reads the board, not the engine's line: a line can
 * stop halfway through a trade, or decline what was offered.
 */
export const isSacrifice = (fen: string, uciMove: string): boolean => {
  const { board, gained, to } = playMove(fen, uciMove);
  const after = board.fen();
  const enemy = board.turn();
  const mover: Color = enemy === "w" ? "b" : "w";
  const from = uciMove.slice(0, 2) as Square;

  const isOffered = (square: Square) =>
    getWaysToTake(after, square, enemy).some(({ taken, by, givenBack }) => {
      const lost = taken - givenBack - gained;
      // A knight for two pawns counts. A trade that loses a pawn doesn't.
      const isForPawns = taken === MINOR_PIECE && by === "p";
      return lost >= (isForPawns ? 1 : REAL_LOSS);
    }) && !wasLostAnyway(fen, square === to ? from : square);
  return piecesOf(board, mover).some(isOffered);
};

/**
 * What a move wins just by taking or making a queen, in pawns. Anyone sees a
 * piece that is there to take, so that is no find, however good it is.
 */
export const getFreeMaterial = (fen: string, uciMove: string): number => {
  const { board, gained, to } = playMove(fen, uciMove);
  const lost = gainFromTaking(board.fen(), to, board.turn()) ?? 0;
  return Math.max(0, gained - lost);
};

const playMove = (fen: string, uciMove: string) => {
  const board = new Chess(fen);
  const { captured, promotion, to } = board.move(uciMove);
  const gained =
    (captured ? valueOf(captured) : 0) +
    (promotion ? valueOf(promotion) - 1 : 0);
  return { board, gained, to };
};

/** Pawns and the king are never sacrificed. */
const piecesOf = (board: Chess, color: Color): Square[] =>
  board
    .board()
    .flat()
    .flatMap((piece) =>
      piece?.color === color && piece.type !== "p" && piece.type !== "k"
        ? [piece.square]
        : []
    );

/**
 * What `enemy` can take on a square, and what the best capture in reply gives
 * back: on the same square, or something that was in danger already. Something
 * that can be taken only because of the sacrifice is what it was for.
 */
const getWaysToTake = (fen: string, square: Square, enemy: Color) => {
  if (!gainFromTaking(fen, square, enemy)) return [];
  const mover: Color = enemy === "w" ? "b" : "w";
  const beforeTaking = passTurn(fen, mover);
  const board = new Chess(fen);
  const inDanger = piecesOf(board, enemy).filter((target) =>
    gainFromTaking(beforeTaking, target, mover)
  );
  return board
    .moves({ verbose: true })
    .filter((move) => move.to === square && move.captured)
    .map(({ captured, promotion, piece, after }) => ({
      by: piece,
      taken: valueOf(captured!) + (promotion ? valueOf(promotion) - 1 : 0),
      givenBack: Math.max(
        ...[square, ...inDanger].map(
          (target) => gainFromTaking(after, target, mover) ?? 0
        )
      ),
    }));
};

/**
 * A piece that couldn't be saved isn't given up by choice. That is when it has
 * no safe square, or when another piece is in danger too.
 */
const wasLostAnyway = (fen: string, square: Square): boolean => {
  const board = new Chess(fen);
  const enemy: Color = board.turn() === "w" ? "b" : "w";
  const enemyToMove = passTurn(fen, enemy);
  const isInDanger = (at: Square) =>
    (gainFromTaking(enemyToMove, at, enemy) ?? 0) >= REAL_LOSS;
  if (!isInDanger(square)) return false;

  const isAlone = piecesOf(board, board.turn()).every(
    (other) => other === square || !isInDanger(other)
  );
  const canEscape = board
    .moves({ square, verbose: true })
    .some(({ after, to }) => !gainFromTaking(after, to, enemy));
  return !isAlone || !canEscape;
};

/** Also while in check, because a piece can be in danger at the same time. */
const passTurn = (fen: string, to: Color): string => {
  const [pieces, , castling, , ...clocks] = fen.split(" ");
  return [pieces, to, castling, "-", ...clocks].join(" ");
};
