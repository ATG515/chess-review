export { ENDGAME_TYPES } from "./list";
export { getEndgameSource, loadEndgames } from "./endgames";
export { findFact } from "./facts";
export type { EndgameEnd, EndgameEnding } from "./goal";
export { boardKey } from "./board";
export { chanceOf, findNote, keepsGoal } from "./judge";
export {
  EndgameSession,
  type EndgameSessionOptions,
  type EndgameState,
  type Verdict,
} from "./session";
export { createTestStorage, type HalfwayTest } from "./storage";
export type {
  EndgameCitation,
  EndgameMistake,
  EndgameNote,
  EndgamePosition,
  EndgameSource,
  EndgameSummary,
  EndgameType,
  EndgameTypeId,
  EndgameWords,
  GoodMove,
} from "./types";
