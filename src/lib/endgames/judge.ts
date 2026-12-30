import type { AnalysedPosition, Side } from "@/core";
import { boardKey } from "./board";
import type { EndgameMistake, EndgamePosition, GoodMove } from "./types";

/**
 * When a move gives the goal away. Tried on 845 moves with known results, it
 * was right on all of them. See docs/ENDGAMES.md.
 */
const COSTS = 10;
/** Below this chance of winning, a win isn't one any more. */
const STILL_WON = 70;
/** In drawn positions the engine gave the player 42 to 62, in lost ones up to 18. */
const STILL_HELD = 38;

/** The player's chance of winning, 0 to 100. */
export const chanceOf = ({ lines }: AnalysedPosition, side: Side): number => {
  const white = lines[0].whiteWinChance;
  return side === "white" ? white : 100 - white;
};

/** Whether the player can still reach the goal from here. */
export const keepsGoal = (goal: EndgamePosition["goal"], chance: number) =>
  chance >= (goal === "win" ? STILL_WON : STILL_HELD);

/** Whether a move gave the goal away, from the chances before and after it. */
export const givesGoalAway = (
  goal: EndgamePosition["goal"],
  before: number,
  after: number
) => before - after >= COSTS && !keepsGoal(goal, after);

/** What was written about this board. */
export const findNote = ({ notes }: EndgamePosition, fen: string) => {
  const key = boardKey(fen);
  return notes.find((note) => boardKey(note.fen) === key);
};

/** What was written about one move on it. */
export const findMoveNote = (
  position: EndgamePosition,
  fen: string,
  san: string
):
  | { kind: "good"; note: GoodMove }
  | { kind: "mistake"; note: EndgameMistake }
  | undefined => {
  const note = findNote(position, fen);
  const good = note?.good.find((move) => move.san === san);
  if (good) return { kind: "good", note: good };
  const mistake = note?.mistakes.find((move) => move.san === san);
  return mistake && { kind: "mistake", note: mistake };
};
