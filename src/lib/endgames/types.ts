import type { Side } from "@/core";

export type EndgameTypeId =
  | "checkmates"
  | "pawn"
  | "rook"
  | "queen"
  | "bishop"
  | "knight"
  | "different-pieces";

/** Where a method comes from. */
export interface EndgameSource {
  title: string;
  author: string;
  authorTitle?: "GM" | "IM" | "FM";
  kind: "book" | "article";
  /** For a book, the publisher's free sample or the free full text. */
  url: string;
}

export interface EndgameCitation {
  source: string;
  /** The chapter, ending or example, as the source names it. */
  at: string;
  /** The page of the linked file that lists or shows it. */
  page?: number;
}

/** A headline in two halves, and one or two sentences. */
export interface EndgameWords {
  first: string; // at most 28 characters
  second: string; // at most 28 characters
  text: string; // at most 150 characters, or 130 for the idea
}

/** Enough of a position to show its card, without loading the rest of it. */
export interface EndgameSummary {
  /** Progress is saved by it, so it never changes. */
  id: string;
  name: string; // at most 26 characters
  /** The player is always the side to move. */
  fen: string;
  goal: "win" | "draw";
  /** 1 is easy, 2 intermediate and 3 difficult. */
  difficulty: 1 | 2 | 3;
}

/** One entry of the first list, with the positions under it, easiest first. */
export interface EndgameType {
  id: EndgameTypeId;
  name: string; // at most 24 characters
  text: string; // at most 90 characters
  positions: EndgameSummary[];
}

/** A move that keeps the goal, and why. */
export interface GoodMove {
  san: string;
  say: EndgameWords;
}

/** A move that gives the goal away, and why. */
export interface EndgameMistake extends GoodMove {
  /** The reply that shows it. Empty when the mistake is stalemate at once. */
  punishedBy: string[];
}

/**
 * What to say on one board. Find it by the position, not by the move number:
 * the same board can come up by another order of moves. Compare the FEN without
 * its last two numbers.
 */
export interface EndgameNote {
  fen: string;
  /** Points at the idea without naming the move. At most 100 characters. */
  hint: string;
  /** The first one is the move of `line`, if the board is on it. */
  good: GoodMove[];
  mistakes: EndgameMistake[];
}

export interface EndgamePosition extends EndgameSummary {
  type: EndgameTypeId;
  side: Side;
  /**
   * What is enough to pass, for a win:
   * - `mate`: checkmate.
   * - `promotion`: a new queen that can't be taken, in a position still won.
   * - `bare-king`: the other side has only its king left, and it is still won.
   * Checkmate always passes.
   */
  passAt?: "mate" | "promotion" | "bare-king";
  /**
   * For a draw: how many moves the player has to survive. A draw on the board
   * before that passes too.
   */
  holdFor?: number;
  /** The player's moves in `line`. Good play, but not proven to be shortest. */
  movesToGoal: number;
  /** How many of them are the only move that keeps the goal. */
  onlyMoves: number;
  /** The computer the player is tested against. An id from `src/lib/play`. */
  opponent: { level: "expert" | "unbeatable"; why: string };
  /** Shown before the player starts. */
  idea: EndgameWords;
  sources: EndgameCitation[];
  /** Squares the idea is about. */
  keySquares?: string[];
  /**
   * What to do, in order. A step is done once `after` moves of `line`, both
   * sides', are on the board.
   */
  steps: { text: string; after: number }[];
  /** A good way to play it, both sides' moves. */
  line: string[];
  notes: EndgameNote[];
}
