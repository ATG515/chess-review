import type { AnalysedPosition, Side } from "@/core";
import { boardKey } from "./board";
import type { EndgameMistake, EndgamePosition, GoodMove } from "./types";

/**
 * When a move gives the goal away. The limits come from about 1,500 moves with
 * known results. See docs/ENDGAMES.md.
 */
const COSTS = 10;
/** Drawn positions scored up to 62 for the player, won ones 63 or more. */
const STILL_WON = 62;
/** Lost positions scored up to 38, drawn ones 42 or more. */
const STILL_HELD = 40;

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
