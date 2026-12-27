import type { CourseMove } from "@/lib/learn";
import type { PracticeLine } from "./lines";

/** What the player sees after a move that isn't the line's. */
export interface Tried {
  /** Sound, but another move than the line's. It is never called wrong. */
  sound: boolean;
  san: string;
  uci: string;
  fen: string;
  /** What is wrong with it, or what it does. */
  text: string;
  /** The reply that shows it, in engine notation. */
  reply?: string;
}

export type Phase =
  /** The opponent is about to move. */
  | { name: "reply" }
  | { name: "ask"; hint?: boolean }
  | { name: "thinking"; uci: string; fen: string }
  | { name: "tried"; tried: Tried }
  | { name: "shown" }
  | { name: "ended" };

export interface LineResult {
  line: PracticeLine;
  /** The steps the player didn't find alone. Empty: all from memory. */
  slips: number[];
}

export interface PracticeState {
  lines: PracticeLine[];
  /** The line being played. */
  index: number;
  /** How many of the line's moves are on the board. */
  step: number;
  phase: Phase;
  slips: number[];
  results: LineResult[];
  isDone: boolean;
}

export type PracticeEvent =
  | { type: "replied" }
  | { type: "right" }
  | { type: "thinking"; uci: string; fen: string }
  | { type: "tried"; tried: Tried }
  | { type: "failed" }
  | { type: "hint" }
  | { type: "show" }
  | { type: "again" }
  | { type: "next" }
  | { type: "stop" };

export const startPractice = (lines: PracticeLine[]): PracticeState => ({
  lines,
  index: 0,
  step: 0,
  phase: { name: "reply" },
  slips: [],
  results: [],
  isDone: lines.length === 0,
});

/** The move the line wants now. Only while it is the player's turn. */
export const wanted = ({
  lines,
  index,
  step,
}: PracticeState): CourseMove | undefined => lines[index]?.path[step];

const slip = ({ slips, step }: PracticeState) =>
  slips.includes(step) ? slips : [...slips, step];

export const practiceReducer = (
  state: PracticeState,
  event: PracticeEvent
): PracticeState => {
  const { phase, step, index, lines } = state;
  switch (event.type) {
    case "replied":
      return phase.name === "reply"
        ? { ...state, step: step + 1, phase: { name: "ask" } }
        : state;
    case "right": {
      const next = step + 1;
      const { slips } = state;
      return next < lines[index].path.length
        ? { ...state, step: next, phase: { name: "reply" } }
        : {
            ...state,
            step: next,
            phase: { name: "ended" },
            results: [...state.results, { line: lines[index], slips }],
          };
    }
    case "thinking":
      return {
        ...state,
        phase: { name: "thinking", uci: event.uci, fen: event.fen },
      };
    case "tried":
      return {
        ...state,
        phase: { name: "tried", tried: event.tried },
        // A sound move only means that the player is thinking of another line.
        slips: event.tried.sound ? state.slips : slip(state),
      };
    case "failed":
    case "again":
      return { ...state, phase: { name: "ask" } };
    case "hint":
      return {
        ...state,
        phase: { name: "ask", hint: true },
        slips: slip(state),
      };
    case "show":
      return { ...state, phase: { name: "shown" }, slips: slip(state) };
    case "next":
      return index + 1 < lines.length
        ? {
            ...state,
            index: index + 1,
            step: 0,
            phase: { name: "reply" },
            slips: [],
          }
        : { ...state, isDone: true };
    case "stop":
      return { ...state, isDone: true };
  }
};
