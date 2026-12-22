import { Move, Square } from "chess.js";
import { MoveContext } from "./context";
import {
  attackers,
  attacks,
  canCastle,
  forkBy,
  gainFromTaking,
  isStalemate,
  isTrapped,
  kingCover,
  kingSquare,
  material,
  materialWonInLine,
  other,
  pieceAt,
  piecesOf,
  play,
  playLine,
  valueOf,
  winnableTargets,
} from "./position";
import { MistakeTheme, PieceOn, Reason } from "./types";

/**
 * Finds why a move was bad. Every reason about material needs two witnesses:
 * the position itself, and the engine's own line. If they don't agree, a
 * plainer reason is given instead.
 */
export const findMistake = (context: MoveContext): Reason => {
  const { move, mover } = context;

  if (isStalemate(move.after)) return { kind: "stalemate" };

  return (
    findMateMistake(context) ??
    findMaterialMistake(context) ??
    findPositionalMistake(context) ?? {
      kind: "betterMove",
      ...describeBest(move.before, context.best, mover),
    }
  );
};

const findMateMistake = ({
  move,
  reply,
  mateBefore,
  mateAfter,
}: MoveContext): Reason | undefined => {
  const wasLostAnyway = mateBefore !== undefined && mateBefore < 0;

  if (mateAfter !== undefined && mateAfter < 0 && !wasLostAnyway) {
    const inMoves = Math.abs(mateAfter);
    const mate = playLine(move.after, reply).at(-1);
    if (inMoves > 3 || !mate?.san.endsWith("#")) {
      return { kind: "allowsMate", inMoves };
    }

    // Did the piece that moved have the job of covering the mating square?
    const square = mate.to;
    const guarded =
      attacks(move.before, move.from, square) &&
      !attacks(move.after, move.to, square);
    const guard = guarded ? pieceAt(move.before, move.from) : undefined;
    return guard
      ? { kind: "allowsMate", inMoves, square, guard }
      : { kind: "allowsMate", inMoves };
  }

  if (mateBefore !== undefined && mateBefore > 0) {
    if (mateAfter === undefined || mateAfter < 0) {
      return { kind: "missedMate", inMoves: mateBefore };
    }
  }

  return undefined;
};

const findMaterialMistake = (context: MoveContext): Reason | undefined => {
  const { move, mover, best, reply } = context;
  const enemy = other(mover);

  const taken = material(move.after, mover) - material(move.before, mover);
  const lostToReply = materialWonInLine(move.after, reply, enemy);
  const withBest = materialWonInLine(move.before, best, mover);
  const cost = withBest - (taken - lostToReply);
  if (cost < 1) return undefined;

  if (lostToReply >= 1) {
    const loss = findLoss(context, lostToReply);
    if (loss) return loss;
  }
  if (withBest >= 1) return findMissedGain(context, withBest);
  return undefined;
};

const findLoss = (
  { move, mover, reply }: MoveContext,
  lost: number
): Reason | undefined => {
  const enemy = other(mover);
  const answer = play(move.after, reply[0]);
  if (!answer) return undefined;

  const line = playLine(move.after, reply).slice(0, 8);
  const promotion = line.find((m) => m.color === enemy && m.promotion === "q");
  if (promotion && lost >= 4) {
    const byTaking =
      answer.piece === "p" &&
      !!answer.captured &&
      (promotion === answer || promotion.from === answer.to);
    return { kind: "allowsPromotion", byTaking };
  }

  if (answer.captured) {
    const square = capturedSquare(answer);
    const piece = pieceAt(move.after, square)!;
    const gain = gainFromTaking(move.after, square, enemy) ?? 0;
    // The first capture has to explain the loss, not merely start it.
    if (gain >= 1 && gain >= Math.min(lost, valueOf(piece.type)) - 1) {
      return findHangingReason(move, piece, answer);
    }
  }

  const targets = forkBy(answer.after, answer.to);
  if (targets && targets.some((t) => isTakenBy(line, answer, t))) {
    return { kind: "allowsFork", targets };
  }

  const trapped = winnableTargets(answer.after, answer.to).find(
    (target) =>
      isTrapped(answer.after, target) && lost >= valueOf(target.type) - 1
  );
  if (trapped) return { kind: "allowsTrap", piece: trapped };

  return { kind: "losesSoon", piece: biggestLoss(move.after, line, lost) };
};

const capturedSquare = (move: Move): Square =>
  move.isEnPassant() ? (`${move.to[0]}${move.from[1]}` as Square) : move.to;

const findHangingReason = (
  move: Move,
  piece: PieceOn,
  answer: Move
): Reason => {
  const { square } = piece;
  const enemy = answer.color;

  if (square === move.to) {
    const taken = capturedPiece(move);
    if (taken) return { kind: "badCapture", piece, taken };
    return { kind: "movedIntoAttack", piece };
  }

  const gainBefore = gainFromTaking(move.before, square, enemy);
  if (gainBefore !== undefined && gainBefore >= 1) {
    return { kind: "leftAttacked", piece };
  }

  const guard = pieceAt(move.before, move.from)!;
  const guarded = attacks(move.before, move.from, square);
  const stillGuards = attacks(move.after, move.to, square);
  if (gainBefore === 0 && guarded && !stillGuards) {
    const alone = !attackers(move.after, square, move.color).length;
    return { kind: "leftUnguarded", piece, guard, alone };
  }

  const couldReach = attackers(move.before, square, enemy).includes(
    answer.from
  );
  if (!couldReach && attacks(move.after, answer.from, square)) {
    return { kind: "openedLine", piece, moved: guard };
  }

  return { kind: "canBeTaken", piece };
};

export const capturedPiece = (move: Move): PieceOn | undefined =>
  move.captured && {
    type: move.captured,
    color: other(move.color),
    square: capturedSquare(move),
  };

/** Follows a piece through a line to see if the first mover's piece takes it. */
const isTakenBy = (line: Move[], first: Move, target: PieceOn): boolean => {
  let hunter = first.to;
  let square = target.square;
  for (const move of line.slice(1)) {
    if (move.from === hunter && move.to === square && move.captured) {
      return true;
    }
    if (move.from === hunter) hunter = move.to;
    if (move.from === square) square = move.to;
  }
  return false;
};

/** The piece a line wins, but only if the line really wins that much. */
const biggestLoss = (
  fen: string,
  line: Move[],
  lost: number
): PieceOn | undefined => {
  const winner = fen.split(" ")[1];
  const captures = line
    .filter((move) => move.captured && move.color === winner)
    .sort((a, b) => valueOf(b.captured!) - valueOf(a.captured!));
  // After a trade it's unclear which of two equal pieces was the one won.
  const sameValue = captures.filter(
    (move) => valueOf(move.captured!) === valueOf(captures[0].captured!)
  );
  if (new Set(sameValue.map((move) => move.captured)).size > 1) {
    return undefined;
  }
  const biggest = captures[0] && capturedPiece(captures[0]);
  if (!biggest) return undefined;
  const value = valueOf(biggest.type);
  return lost >= value && lost <= value + 1 ? biggest : undefined;
};

const findMissedGain = (
  { move, best, previous }: MoveContext,
  gain: number
): Reason => {
  const first = play(move.before, best[0]);
  const line = playLine(move.before, best).slice(0, 8);

  if (first?.captured) {
    if (previous?.captured && previous.to === first.to) {
      return { kind: "missedTakingBack", square: first.to };
    }
    const piece = capturedPiece(first)!;
    const won = gainFromTaking(move.before, piece.square, move.color) ?? 0;
    if (won >= 1 && won >= valueOf(piece.type) - 1) {
      const free = !attackers(first.after, first.to, piece.color).length;
      return { kind: "missedCapture", piece, free };
    }
  }

  if (
    gain >= 4 &&
    line.some((m) => m.color === move.color && m.promotion === "q")
  ) {
    return { kind: "missedPromotion" };
  }

  const targets = first && forkBy(first.after, first.to);
  if (first && targets?.some((t) => isTakenBy(line, first, t))) {
    return { kind: "missedFork", targets };
  }

  const trapped =
    first &&
    winnableTargets(first.after, first.to).find(
      (target) =>
        isTrapped(first.after, target) && gain >= valueOf(target.type) - 1
    );
  if (trapped) return { kind: "missedTrap", piece: trapped };

  return { kind: "missedWin", piece: biggestLoss(move.before, line, gain) };
};

const findPositionalMistake = ({
  move,
  mover,
  best,
  reply,
}: MoveContext): Reason | undefined => {
  const [first, second] = playLine(move.after, reply.slice(0, 2));
  const cover = kingCover(move.after, mover);
  if (first?.captured && second?.to === first.to && second.piece === "p") {
    if (cover.includes(second.from)) {
      return { kind: "opensKing", square: first.to };
    }
  }

  const bestMove = play(move.before, best[0]);
  const isCastling = move.isKingsideCastle() || move.isQueensideCastle();
  if (move.piece === "k" && !isCastling && canCastle(move.before, mover)) {
    return { kind: "lostCastling" };
  }
  if (bestMove?.isKingsideCastle() || bestMove?.isQueensideCastle()) {
    return { kind: "missedCastling", otherSide: isCastling };
  }

  const enemyHasQueen = piecesOf(move.after, other(mover)).some(
    ({ type }) => type === "q"
  );
  const enemyComesCloser = playLine(move.after, reply.slice(0, 3)).some(
    (m) =>
      m.color !== mover &&
      (m.san.includes("+") ||
        attacksNear(m.after, m.to, kingSquare(m.after, mover)))
  );
  if (
    move.piece === "p" &&
    kingCover(move.before, mover).includes(move.from) &&
    enemyHasQueen &&
    enemyComesCloser
  ) {
    return { kind: "movedKingCover" };
  }

  return undefined;
};

/** True if the piece attacks a square right beside the king. */
const attacksNear = (fen: string, from: Square, king: Square): boolean => {
  const file = king.charCodeAt(0);
  const rank = Number(king[1]);
  for (let f = file - 1; f <= file + 1; f++) {
    for (let r = rank - 1; r <= rank + 1; r++) {
      if (f < 97 || f > 104 || r < 1 || r > 8) continue;
      const square = `${String.fromCharCode(f)}${r}` as Square;
      if (attacks(fen, from, square)) return true;
    }
  }
  return false;
};

const describeBest = (
  fen: string,
  best: string[],
  mover: "w" | "b"
): { san: string; attacks?: PieceOn } => {
  const move = play(fen, best[0]);
  if (!move) return { san: "" };
  const safe = gainFromTaking(move.after, move.to, other(mover)) === 0;
  const target = safe
    ? winnableTargets(move.after, move.to)
        .filter(({ type }) => type !== "p" && type !== "k")
        .sort((a, b) => valueOf(b.type) - valueOf(a.type))[0]
    : undefined;
  return { san: move.san, attacks: target };
};

const THEMES: Partial<Record<Reason["kind"], MistakeTheme>> = {
  movedIntoAttack: "leftSomething",
  badCapture: "leftSomething",
  leftUnguarded: "leftSomething",
  openedLine: "leftSomething",
  leftAttacked: "leftSomething",
  canBeTaken: "leftSomething",
  opensKing: "weakened",
  lostCastling: "weakened",
  movedKingCover: "weakened",
  allowsMate: "tactic",
  allowsFork: "tactic",
  allowsPromotion: "tactic",
  allowsTrap: "tactic",
  losesSoon: "tactic",
  missedTakingBack: "missedMaterial",
  missedCapture: "missedMaterial",
  missedFork: "missedMaterial",
  missedTrap: "missedMaterial",
  missedPromotion: "missedMaterial",
  missedWin: "missedMaterial",
};

export const themeOf = (reason: Reason): MistakeTheme | undefined =>
  THEMES[reason.kind];
