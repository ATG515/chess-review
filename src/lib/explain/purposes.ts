import { Move, Square } from "chess.js";
import type { MoveQuality } from "@/core";
import { MoveContext } from "./context";
import { capturedPiece } from "./mistakes";
import {
  attackers,
  attacks,
  forkBy,
  gainFromTaking,
  isOnlyMove,
  isOpenFile,
  isPassedPawn,
  isStalemate,
  isTrapped,
  materialWonInLine,
  other,
  pieceAt,
  kingSquare,
  piecesOf,
  pinBy,
  play,
  reachOf,
  valueOf,
  winnableTargets,
} from "./position";
import { PieceOn, Reason } from "./types";

export interface PurposeContext extends Pick<
  MoveContext,
  "move" | "mover" | "reply" | "mateAfter" | "mateBefore" | "previous"
> {
  quality?: MoveQuality;
}

/** Finds the most useful true thing to say about what a move does. */
export const findPurpose = (context: PurposeContext): Reason | undefined => {
  const { move, mateAfter, mateBefore, quality } = context;

  if (move.san.endsWith("#")) return { kind: "checkmate" };
  if (isStalemate(move.after)) return { kind: "stalemate" };
  if (isOnlyMove(move.before)) return { kind: "onlyMove" };

  if (quality === "brilliant") {
    const piece = findSacrifice(context);
    if (piece) return { kind: "sacrifice", piece };
  }
  const newMate = mateBefore === undefined || mateBefore < 0;
  if (mateAfter !== undefined && mateAfter > 0 && newMate) {
    return { kind: "forcesMate", inMoves: mateAfter };
  }

  return (
    findPromotion(context) ??
    findCapture(context) ??
    findKingSafety(move) ??
    findThreat(context) ??
    findDefence(move) ??
    findQuietPurpose(move)
  );
};

/** The piece left to be taken, if the enemy can win it. */
const findSacrifice = ({ move, mover }: PurposeContext) => {
  const enemy = other(mover);
  const reply = piecesOf(move.after, mover)
    .filter(({ type }) => type !== "p" && type !== "k")
    .filter(({ square }) => gainFromTaking(move.after, square, enemy))
    .sort((a, b) => valueOf(b.type) - valueOf(a.type));
  return reply.find(({ square }) => square === move.to) ?? reply[0];
};

const findPromotion = ({ move, mover }: PurposeContext) => {
  if (!move.promotion) return undefined;
  if (gainFromTaking(move.after, move.to, other(mover))) return undefined;
  return { kind: "promotes" as const, to: move.promotion };
};

const findCapture = ({
  move,
  mover,
  reply,
  previous,
}: PurposeContext): Reason | undefined => {
  const taken = capturedPiece(move);
  if (!taken) return undefined;

  if (previous?.captured && previous.to === move.to) {
    return { kind: "takesBack", square: move.to };
  }

  const value = valueOf(taken.type);
  const enemy = other(mover);
  const lostBack = gainFromTaking(move.after, move.to, enemy) ?? 0;
  const lostInLine = materialWonInLine(move.after, reply, enemy);
  if (lostBack === 0 && lostInLine <= 0) return { kind: "wins", piece: taken };

  const answer = play(move.after, reply[0]);
  const takesBack = answer?.captured && answer.to === move.to;
  if (takesBack && taken.type !== "p" && move.piece !== "p") {
    const net = value - valueOf(move.piece);
    if (net >= -2 && net <= 2) {
      return { kind: "trades", gives: move.piece, takes: taken.type };
    }
  }
  return { kind: "takes", piece: taken };
};

const findKingSafety = (move: Move): Reason | undefined => {
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    return { kind: "castles" };
  }
  const king = piecesOf(move.before, move.color).find((p) => p.type === "k")!;
  const inCheck = attackers(move.before, king.square, other(move.color)).length;
  if (!inCheck) return undefined;
  return {
    kind: "leavesCheck",
    how: move.piece === "k" ? "king" : "block",
    piece: pieceAt(move.after, move.to)!,
  };
};

const findThreat = ({
  move,
  mover,
  reply,
}: PurposeContext): Reason | undefined => {
  const enemy = other(mover);
  const isSafe = !gainFromTaking(move.after, move.to, enemy);
  if (!isSafe) return undefined;

  const targets = winnableTargets(move.after, move.to)
    .filter(({ type }) => type !== "p" && type !== "k")
    .sort((a, b) => valueOf(b.type) - valueOf(a.type));

  const trapped = targets.find((target) => isTrapped(move.after, target));
  if (trapped && materialWonInLine(move.after, reply, mover) >= 2) {
    return { kind: "traps", piece: trapped };
  }

  const fork = forkBy(move.after, move.to);
  if (fork) return { kind: "forks", targets: fork };

  if (!gainFromTaking(move.before, move.from, enemy)) {
    const fresh = targets.find(
      ({ square }) => !attacks(move.before, move.from, square)
    );
    if (fresh) return { kind: "attacks", piece: fresh };
  }

  const pin = pinBy(move.after, move.to);
  if (pin && pinBy(move.before, move.from)?.piece.square !== pin.piece.square) {
    return { kind: "pins", ...pin };
  }

  if (move.san.endsWith("+")) return { kind: "checks" };
  return undefined;
};

const findDefence = (move: Move): Reason | undefined => {
  const enemy = other(move.color);
  const isSafe = gainFromTaking(move.after, move.to, enemy) === 0;

  if (
    move.piece !== "p" &&
    move.piece !== "k" &&
    isSafe &&
    (gainFromTaking(move.before, move.from, enemy) ?? 0) >= 1
  ) {
    return { kind: "escapes", piece: pieceAt(move.after, move.to)! };
  }

  const saved = piecesOf(move.after, move.color)
    .filter(({ square }) => square !== move.to)
    .sort((a, b) => valueOf(b.type) - valueOf(a.type))
    .find(
      ({ square, type }) =>
        type !== "k" &&
        attacks(move.after, move.to, square) &&
        (gainFromTaking(move.before, square, enemy) ?? 0) >= 1 &&
        gainFromTaking(move.after, square, enemy) === 0
    );
  return saved && { kind: "protects", piece: saved };
};

const HOME_SQUARES: Record<string, Square[]> = {
  wn: ["b1", "g1"],
  wb: ["c1", "f1"],
  bn: ["b8", "g8"],
  bb: ["c8", "f8"],
};

const findQuietPurpose = (move: Move): Reason | undefined => {
  const piece = pieceAt(move.after, move.to)!;
  const moveNumber = Number(move.before.split(" ")[5]);

  if (HOME_SQUARES[piece.color + piece.type]?.includes(move.from)) {
    const weak: Square = piece.color === "w" ? "f7" : "f2";
    const eyes = piece.type === "b" && attacks(move.after, move.to, weak);
    if (eyes && moveNumber <= 10 && pieceAt(move.after, weak)?.type === "p") {
      return { kind: "eyesWeakSquare", piece, square: weak };
    }
    return { kind: "develops", piece };
  }

  if (piece.type === "p") {
    if (moveNumber <= 10 && ["d4", "e4", "d5", "e5"].includes(move.to)) {
      return { kind: "takesCentre" };
    }
    const rank = Number(move.to[1]);
    const advanced = piece.color === "w" ? rank >= 5 : rank <= 4;
    if (advanced && isPassedPawn(move.after, piece)) {
      return { kind: "pushesPassedPawn" };
    }
  }

  const changedFile = move.from[0] !== move.to[0];
  if (piece.type === "r" && changedFile && isOpenFile(move.after, move.to)) {
    return { kind: "takesOpenFile" };
  }
  return undefined;
};

/**
 * The small thing a quiet move does, for when there is nothing bigger to say.
 * Always finds something: at the least, where the piece went.
 */
export const findSmallPurpose = (move: Move): Reason => {
  const piece = pieceAt(move.after, move.to)!;
  const enemy = other(move.color);
  const isSafe = !gainFromTaking(move.after, move.to, enemy);
  const goesTo: Reason = { kind: "goesTo", piece };
  if (!isSafe) return goesTo;

  const pawn = winnableTargets(move.after, move.to).find(
    ({ type, square }) =>
      type === "p" && !attacks(move.before, move.from, square)
  );
  if (pawn && piece.type !== "k") return { kind: "attacksPawn", piece: pawn };

  const king = kingSquare(move.after, move.color);
  if (piece.type === "p") {
    const blocked = piecesOf(move.before, move.color).filter(
      ({ type }) => type === "b" || type === "q"
    );
    const freed = blocked.find(
      ({ square }) =>
        reachOf(move.before, square) === 0 && reachOf(move.after, square) > 0
    );
    if (freed) return { kind: "opensPath", piece: freed };
    const hadNoRoom = reachOf(move.before, king) === 0;
    if (hadNoRoom && reachOf(move.after, king) > 0) {
      return { kind: "givesKingRoom" };
    }
  }

  // Only what is worth protecting: something the enemy looks at.
  const backed = piecesOf(move.after, move.color)
    .filter(({ type, square }) => type !== "k" && square !== move.to)
    .sort((a, b) => valueOf(b.type) - valueOf(a.type))
    .find(
      ({ square }) =>
        attackers(move.after, square, enemy).length > 0 &&
        attacks(move.after, move.to, square) &&
        !attacks(move.before, move.from, square)
    );
  if (backed) return { kind: "backsUp", guard: piece, piece: backed };

  if (piece.type === "k") {
    const toCentre = (square: Square) =>
      Math.abs(square.charCodeAt(0) - 100.5) +
      Math.abs(Number(square[1]) - 4.5);
    const queens = [move.color, enemy].some((color) =>
      piecesOf(move.after, color).some(({ type }) => type === "q")
    );
    return !queens && toCentre(move.to) < toCentre(move.from)
      ? { kind: "movesKingUp" }
      : goesTo;
  }
  if (piece.type === "p") {
    const rank = Number(move.to[1]);
    const pastMiddle = move.color === "w" ? rank >= 5 : rank <= 4;
    return pastMiddle ? { kind: "gainsSpace" } : goesTo;
  }
  const gained = reachOf(move.after, move.to) - reachOf(move.before, move.from);
  return gained >= 3 ? { kind: "gainsReach", piece } : goesTo;
};

/** The piece a move leaves in place that the played move had pulled away. */
export const findKeptGuard = (
  move: Move,
  mistake: Reason | undefined
): Reason | undefined => {
  let guard: PieceOn | undefined;
  let square: Square | undefined;
  let piece: PieceOn | undefined;
  if (mistake?.kind === "leftUnguarded") {
    guard = mistake.guard;
    piece = mistake.piece;
    square = piece.square;
  } else if (mistake?.kind === "allowsMate") {
    guard = mistake.guard;
    square = mistake.square;
  }
  if (!guard || !square || move.from === guard.square) return undefined;
  if (piece && move.from === piece.square) return undefined;
  if (!attacks(move.after, guard.square, square)) return undefined;
  if (piece && gainFromTaking(move.after, square, other(move.color))) {
    return undefined;
  }
  return { kind: "keepsGuard", guard, piece, square };
};
