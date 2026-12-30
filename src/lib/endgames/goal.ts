import type { Chess } from "chess.js";
import { colorOf } from "./board";
import type { EndgamePosition } from "./types";

export type EndgameEnding =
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
 * Whether the player has survived for long enough. It only counts if the
 * position is also still held, which takes the engine to say. A win has no such
 * end: it is played until checkmate.
 */
export const hasHeldOn = (
  { goal, holdFor = Infinity }: Pick<EndgamePosition, "goal" | "holdFor">,
  /** The player's moves so far. */
  own: number
) => goal === "draw" && own >= holdFor;
