/** The moves on the learning board: the line, and at most one way off it. */
export interface BoardMoves {
  /** From the start of the game. Always moves that the course knows. */
  line: string[];
  /** How many of them are on the board. */
  ply: number;
  off?: {
    /** How many moves of the line come before it. */
    base: number;
    sans: string[];
    /** How many of them are on the board. 0 while the board is on the line. */
    step: number;
  };
}

export type BoardAction =
  /** `known` says whether the move is in the course. */
  | { type: "play"; san: string; known: boolean }
  /** Counts the moves in `shownMoves`. */
  | { type: "step"; ply: number }
  | { type: "stepOff"; step: number }
  | { type: "back" }
  | { type: "forget" }
  | { type: "restart"; line: string[]; ply: number };

export const isOff = ({ off }: BoardMoves) => !!off?.step;

/** Every move of the way the board is on, also those still to come. */
export const shownMoves = (state: BoardMoves): string[] =>
  state.off?.step
    ? [...state.line.slice(0, state.off.base), ...state.off.sans]
    : state.line;

export const shownPly = ({ ply, off }: BoardMoves): number =>
  off?.step ? off.base + off.step : ply;

export function moveBoard(state: BoardMoves, action: BoardAction): BoardMoves {
  const { line, ply, off } = state;
  switch (action.type) {
    case "play": {
      const { san, known } = action;
      if (off?.step) {
        const sans = [...off.sans.slice(0, off.step), san];
        // Playing on along the same way keeps what comes after it.
        const same = off.sans[off.step] === san;
        return {
          ...state,
          off: { ...off, sans: same ? off.sans : sans, step: off.step + 1 },
        };
      }
      if (line[ply] === san) return { ...state, ply: ply + 1 };
      if (known) return { line: [...line.slice(0, ply), san], ply: ply + 1 };
      return { line, ply, off: { base: ply, sans: [san], step: 1 } };
    }
    case "step":
      if (off?.step && action.ply > off.base) {
        return { ...state, off: { ...off, step: action.ply - off.base } };
      }
      return { line, ply: action.ply, off: off && { ...off, step: 0 } };
    case "stepOff":
      return off
        ? { line, ply: off.base, off: { ...off, step: action.step } }
        : state;
    case "back":
      return { line, ply: off?.base ?? ply, off: off && { ...off, step: 0 } };
    case "forget":
      return { line, ply: off?.step ? off.base : ply };
    case "restart":
      return { line: action.line, ply: action.ply };
  }
}
