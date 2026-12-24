import { Chess, type Color, type Square } from "chess.js";
import { gainFromTaking, valueOf } from "@/lib/exchange";

/** Giving up less than this is a trade, not a sacrifice. */
const REAL_LOSS = 2;
const MINOR_PIECE = 3;

/** Whether a move gives up a piece. */
export const isSacrifice = (fen: string, uciMove: string): boolean =>
  getSacrificed(fen, uciMove).length > 0;

/**
 * The squares where a move lets the opponent win a piece, not counting what
 * the mover takes for it at once. It reads the board, not the engine's line: a
 * line can stop halfway through a trade, or decline what was offered.
 */
export const getSacrificed = (fen: string, uciMove: string): Square[] => {
  const { board, gained, to } = playMove(fen, uciMove);
  const after = board.fen();
  const enemy = board.turn();
  const mover: Color = enemy === "w" ? "b" : "w";
  const from = uciMove.slice(0, 2) as Square;

  const isOffered = (square: Square) => {
    const losses = getWaysToTake(after, square, enemy, square === to).flatMap(
      ({ taken, by, givenBack }) => {
        const lost = taken - givenBack - gained;
        // A knight for two pawns counts. A trade that loses a pawn doesn't.
        const isForPawns = taken === MINOR_PIECE && by === "p";
        return lost >= (isForPawns ? 1 : REAL_LOSS) ? [lost] : [];
      }
    );
    if (!losses.length) return false;
    const { danger, hadToGo } = getDanger(fen, square === to ? from : square);
    return !hadToGo || Math.max(danger, ...losses) - hadToGo >= REAL_LOSS;
  };
  return piecesOf(board, mover).filter(isOffered);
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

/** Taking a piece for one worth no more, which most players look at first. */
export const isTrade = (fen: string, uciMove: string): boolean => {
  const { captured, piece } = new Chess(fen).move(uciMove);
  return (
    captured !== undefined &&
    captured !== "p" &&
    valueOf(captured) >= valueOf(piece)
  );
};

/**
 * Moving a piece out of danger, when none of the other moves saves it too.
 * Then those are worse because they lose it, which anyone sees.
 */
export const isPlainRescue = (
  fen: string,
  uciMove: string,
  otherMoves: string[]
): boolean => {
  const from = uciMove.slice(0, 2) as Square;
  const isSafe = (move: string) => {
    const { board, to } = playMove(fen, move);
    return !gainFromTaking(board.fen(), to, board.turn());
  };
  return (
    new Chess(fen).get(from)?.type !== "k" &&
    getDanger(fen, from).danger > 0 &&
    isSafe(uciMove) &&
    !otherMoves.some((move) => move.startsWith(from) && isSafe(move))
  );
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
 * back. A piece that moves there is given up, whatever else can be won: only
 * taking back on the same square counts. A piece that was left there isn't
 * given up when something else that is in danger pays for it.
 */
const getWaysToTake = (
  fen: string,
  square: Square,
  enemy: Color,
  hasMoved: boolean
) => {
  if (!gainFromTaking(fen, square, enemy)) return [];
  const mover: Color = enemy === "w" ? "b" : "w";
  const beforeTaking = passTurn(fen, mover);
  const board = new Chess(fen);
  const inDanger = hasMoved
    ? []
    : piecesOf(board, enemy).filter((target) =>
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
 * What the enemy was about to win on a square, in pawns, and how much of it
 * couldn't be saved. A piece that had to go isn't given up by choice. That is
 * when it has no safe square, or when another piece is in danger too: then the
 * smaller one had to go. Leaving a queen to save a knight is a choice again.
 */
const getDanger = (fen: string, square: Square) => {
  const board = new Chess(fen);
  const enemy: Color = board.turn() === "w" ? "b" : "w";
  const enemyToMove = passTurn(fen, enemy);
  const lossOn = (at: Square) => gainFromTaking(enemyToMove, at, enemy) ?? 0;
  const danger = lossOn(square);
  if (danger < REAL_LOSS) return { danger, hadToGo: 0 };

  const canEscape = board
    .moves({ square, verbose: true })
    .some(({ after, to }) => !gainFromTaking(after, to, enemy));
  if (!canEscape) return { danger, hadToGo: danger };

  const others = piecesOf(board, board.turn())
    .filter((other) => other !== square)
    .map(lossOn)
    .filter((loss) => loss >= REAL_LOSS);
  return {
    danger,
    hadToGo: others.length ? Math.min(danger, ...others) : 0,
  };
};

/** Also while in check, because a piece can be in danger at the same time. */
const passTurn = (fen: string, to: Color): string => {
  const [pieces, , castling, , ...clocks] = fen.split(" ");
  return [pieces, to, castling, "-", ...clocks].join(" ");
};
