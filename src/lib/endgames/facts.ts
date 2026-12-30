import { Chess, type Move, type Square } from "chess.js";
import { piecesOf } from "./board";
import type { EndgameWords } from "./types";

const FILES = "abcdefgh";
const fileOf = (square: Square) => FILES.indexOf(square[0]);
const rankOf = (square: Square) => Number(square[1]) - 1;

/** In king moves. */
const distance = (a: Square, b: Square) =>
  Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));

const nameOf = (color: "w" | "b") => (color === "w" ? "White" : "Black");
const other = (color: "w" | "b") => (color === "w" ? "b" : "w");
const kingOf = (chess: Chess, color: "w" | "b") =>
  piecesOf(chess, color).find(({ type }) => type === "k")!.square;

/** How far a pawn has come, from 1 on its first square to 7. */
const progressOf = (square: Square, color: "w" | "b") =>
  color === "w" ? rankOf(square) : 7 - rankOf(square);

const isPassed = (chess: Chess, square: Square, color: "w" | "b") =>
  !piecesOf(chess, other(color)).some(
    (piece) =>
      piece.type === "p" &&
      Math.abs(fileOf(piece.square) - fileOf(square)) <= 1 &&
      progressOf(piece.square, color) > progressOf(square, color)
  );

/** How many squares a lone king can walk to while nothing else moves. */
export function roomOf(fen: string, color: "w" | "b"): number {
  const chess = new Chess(fen);
  const start = kingOf(chess, color);
  // Lines go through the king, so that it can't hide behind itself.
  chess.remove(start);
  const pieces = piecesOf(chess, other(color)).map(({ square }) => square);
  const seen = new Set<Square>([start]);
  const queue = [start];
  for (const from of queue) {
    for (const file of [-1, 0, 1]) {
      for (const rank of [-1, 0, 1]) {
        const letter = FILES[fileOf(from) + file];
        const number = rankOf(from) + rank + 1;
        if (!letter || number < 1 || number > 8) continue;
        const to = `${letter}${number}` as Square;
        if (seen.has(to) || pieces.includes(to)) continue;
        if (chess.attackers(to, other(color)).length) continue;
        seen.add(to);
        queue.push(to);
      }
    }
  }
  return seen.size - 1;
}

/** Less than this is no progress worth a sentence. */
const SMALLER = 0.8;

const findSmallerBox = (
  move: Move,
  before: Chess
): EndgameWords | undefined => {
  const them = other(move.color);
  if (piecesOf(before, them).length > 1 || move.piece === "k") return undefined;
  const had = roomOf(move.before, them);
  const has = roomOf(move.after, them);
  if (has === 0 || has > had * SMALLER) return undefined;
  return {
    first: "The box",
    second: "gets smaller.",
    text: `${nameOf(them)}’s king had ${had} squares it could walk to. Now it has ${has}.`,
  };
};

/** The rook stands between their king and a passed pawn. */
const findCutOff = (move: Move, after: Chess): EndgameWords | undefined => {
  if (move.piece !== "r") return undefined;
  const them = other(move.color);
  const king = kingOf(after, them);
  const between = (square: Square, of: (square: Square) => number) => {
    const low = Math.min(of(king), of(square));
    const high = Math.max(of(king), of(square));
    return (rook: Square) => of(rook) > low && of(rook) < high;
  };
  const pawn = [...piecesOf(after, move.color), ...piecesOf(after, them)].find(
    ({ type, square, color }) =>
      type === "p" &&
      isPassed(after, square, color) &&
      [fileOf, rankOf].some((of) => {
        const isBetween = between(square, of);
        return isBetween(move.to) && !isBetween(move.from);
      })
  );
  if (!pawn || after.attackers(move.to, them).length) return undefined;
  const byFile = between(pawn.square, fileOf)(move.to);
  return {
    first: "The king",
    second: "is cut off.",
    text: `${nameOf(them)}’s king can’t cross the ${
      byFile ? `${move.to[0]}-file` : `row of your rook`
    } to get to the pawn on ${pawn.square}.`,
  };
};

const findBehindPawn = (move: Move, after: Chess): EndgameWords | undefined => {
  if (
    move.piece !== "r" ||
    after.attackers(move.to, other(move.color)).length
  ) {
    return undefined;
  }
  const isBehind = (rook: Square, pawn: Square, color: "w" | "b") =>
    rook[0] === pawn[0] && progressOf(rook, color) < progressOf(pawn, color);
  const pawn = (["w", "b"] as const)
    .flatMap((color) => piecesOf(after, color))
    .find(
      ({ type, square, color }) =>
        type === "p" &&
        isPassed(after, square, color) &&
        after.attackers(square, move.color).includes(move.to) &&
        isBehind(move.to, square, color) &&
        !isBehind(move.from, square, color)
    );
  if (!pawn) return undefined;
  return {
    first: "The rook goes",
    second: "behind the pawn.",
    text:
      pawn.color === move.color
        ? "It guards the pawn all the way, and gets more room with each step."
        : "It can attack the pawn from there, however far it goes.",
  };
};

const findOpposition = (move: Move, after: Chess): EndgameWords | undefined => {
  if (move.piece !== "k" || move.captured) return undefined;
  const them = other(move.color);
  const all = [...piecesOf(after, "w"), ...piecesOf(after, "b")];
  if (all.some(({ type }) => type !== "k" && type !== "p")) return undefined;
  const king = kingOf(after, them);
  const files = Math.abs(fileOf(king) - fileOf(move.to));
  const ranks = Math.abs(rankOf(king) - rankOf(move.to));
  if (!(files === 0 && ranks === 2) && !(ranks === 0 && files === 2)) {
    return undefined;
  }
  // With a pawn move to spare, they wouldn't have to give way.
  const replies = after.moves({ verbose: true });
  if (!replies.every(({ piece }) => piece === "k")) return undefined;
  return {
    first: "You took",
    second: "the opposition.",
    text: `The kings stand face to face, and it’s ${nameOf(them)}’s turn. So ${nameOf(them)}’s king has to step aside or back.`,
  };
};

/** The king gets close enough to stop a passed pawn on its own. */
const findSquareOfPawn = (
  move: Move,
  after: Chess
): EndgameWords | undefined => {
  if (move.piece !== "k") return undefined;
  const them = other(move.color);
  const theirs = piecesOf(after, them);
  if (theirs.some(({ type }) => type !== "k" && type !== "p")) return undefined;
  const pawn = theirs.find(({ type, square }) => {
    if (type !== "p" || !isPassed(after, square, them)) return false;
    const steps = 7 - progressOf(square, them);
    // From its first square, a pawn can take two steps at once.
    const needs = steps === 6 ? 5 : steps;
    const goal = `${square[0]}${them === "w" ? 8 : 1}` as Square;
    return (
      distance(move.to, goal) <= needs && distance(move.from, goal) > needs
    );
  });
  return (
    pawn && {
      first: "Your king is",
      second: "in the square.",
      text: `It’s close enough to stop the pawn on ${pawn.square} from here.`,
    }
  );
};

const findKingAhead = (
  move: Move,
  before: Chess,
  after: Chess
): EndgameWords | undefined => {
  // Out of check, or with a queen on the board, a king has other worries.
  if (move.piece !== "k" || before.inCheck()) return undefined;
  if (piecesOf(after, other(move.color)).some(({ type }) => type === "q")) {
    return undefined;
  }
  const isAhead = (king: Square, pawn: Square) =>
    Math.abs(fileOf(king) - fileOf(pawn)) <= 1 &&
    progressOf(king, move.color) > progressOf(pawn, move.color);
  const mine = piecesOf(after, move.color);
  const pawn = mine.find(
    ({ type, square }) =>
      type === "p" &&
      // On the edge, a king in front of its pawn gets in the way.
      !"ah".includes(square[0]) &&
      isPassed(after, square, move.color) &&
      isAhead(move.to, square) &&
      !isAhead(move.from, square)
  );
  return (
    pawn && {
      first: "The king goes first,",
      second: "the pawn follows.",
      text: `Your king is in front of the pawn on ${pawn.square} now, where it can clear the way.`,
    }
  );
};

/** Something true about a good move that can be read from the board. */
export function findFact(move: Move): EndgameWords | undefined {
  const before = new Chess(move.before);
  const after = new Chess(move.after);
  return (
    findSmallerBox(move, before) ??
    findCutOff(move, after) ??
    findBehindPawn(move, after) ??
    findOpposition(move, after) ??
    findSquareOfPawn(move, after) ??
    findKingAhead(move, before, after)
  );
}
