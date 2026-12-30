import type { Chess } from "chess.js";
import { colorOf, piecesOf } from "./board";
import type { EndgamePosition } from "./types";

export type EndgameEnding =
  /** Ways that count for a win. */
  | "promotion"
  | "bare-king"
  /** The player held on for long enough. */
  | "held"
  /** By the rules. */
  | "checkmate"
  | "stalemate"
  | "repetition"
  | "insufficient-material"
  | "fifty-moves"
  | "resigned";

export interface EndgameEnd {
  passed: boolean;
  how: EndgameEnding;
}

/** The end by the rules of chess, if this is one. */
export function endByRules(
  chess: Chess,
  { goal, side }: Pick<EndgamePosition, "goal" | "side">
): EndgameEnd | undefined {
  if (chess.isCheckmate()) {
    return { passed: chess.turn() !== colorOf(side), how: "checkmate" };
  }
  const draw = chess.isStalemate()
    ? "stalemate"
    : chess.isInsufficientMaterial()
      ? "insufficient-material"
      : chess.isThreefoldRepetition()
        ? "repetition"
        : chess.isDrawByFiftyMoves()
          ? "fifty-moves"
          : undefined;
  return draw && { passed: goal === "draw", how: draw };
}

/**
 * The goal, as far as the board shows it. It only counts if the position is
 * also still won, or still held, which takes the engine to say. Call it after a
 * move of the player.
 */
export function reachedOnBoard(
  chess: Chess,
  {
    side,
    goal,
    passAt,
    holdFor = Infinity,
  }: Pick<EndgamePosition, "side" | "goal" | "passAt" | "holdFor">,
  /** The player's moves so far, in standard notation. */
  own: string[]
): EndgameEnding | undefined {
  if (goal === "draw") return own.length >= holdFor ? "held" : undefined;
  if (passAt === "bare-king") {
    const theirs = piecesOf(chess, side === "white" ? "b" : "w");
    return theirs.length === 1 ? "bare-king" : undefined;
  }
  if (passAt !== "promotion") return undefined;
  if (!own.some((san) => san.includes("=Q"))) return undefined;
  // Whatever the reply, a queen has to be left.
  const queens = piecesOf(chess, colorOf(side)).filter(
    ({ type }) => type === "q"
  );
  const canTakeOne = chess
    .moves({ verbose: true })
    .some(({ captured }) => captured === "q");
  return queens.length > (canTakeOne ? 1 : 0) ? "promotion" : undefined;
}
