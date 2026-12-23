import type { Square } from "chess.js";
import type { AnalysedPosition, MoveQuality } from "@/core";
import type { TryExplanation } from "@/lib/explain";

export interface Tried {
  uci: string;
  san: string;
  fen: string;
  from: Square;
  to: Square;
  /** Missing while the engine is still looking at it. */
  verdict?: {
    explanation: TryExplanation;
    quality: MoveQuality;
    after: AnalysedPosition;
  };
  /** The engine couldn't judge it. */
  failed?: boolean;
}

/** What the board is being used for. */
export type Mode =
  | { kind: "game" }
  /** Playing through one of the engine's lines. */
  | { kind: "line"; index: number; step: number; playing: boolean }
  /** Finding a better move than the one played. */
  | { kind: "try"; tried?: Tried };

export interface ReviewState {
  /** The move being looked at. 0 is the start of the game. */
  ply: number;
  mode: Mode;
  tab: "overview" | "analysis";
}

export type ReviewAction =
  | { type: "goTo"; ply: number }
  | { type: "tab"; tab: ReviewState["tab"] }
  | { type: "openLine"; index: number }
  | { type: "lineStep"; step: number }
  | { type: "playPause"; length: number }
  | { type: "tick"; length: number }
  | { type: "try" }
  | { type: "tried"; tried: Tried }
  | { type: "backToGame" };

export const START: ReviewState = {
  ply: 0,
  mode: { kind: "game" },
  tab: "overview",
};

export function reviewReducer(
  state: ReviewState,
  action: ReviewAction
): ReviewState {
  const { mode } = state;
  switch (action.type) {
    case "goTo":
      // The overview is about the whole game. Looking at a move is not.
      return {
        ply: action.ply,
        mode: { kind: "game" },
        tab: "analysis",
      };
    case "tab":
      return { ...state, tab: action.tab };
    case "openLine":
      return {
        ...state,
        tab: "analysis",
        mode: { kind: "line", index: action.index, step: 0, playing: true },
      };
    case "lineStep":
      if (mode.kind !== "line") return state;
      // Stepping by hand takes over from playing.
      return { ...state, mode: { ...mode, step: action.step, playing: false } };
    case "playPause": {
      if (mode.kind !== "line") return state;
      const atEnd = mode.step >= action.length - 1;
      return {
        ...state,
        mode: {
          ...mode,
          playing: !mode.playing,
          step: !mode.playing && atEnd ? 0 : mode.step,
        },
      };
    }
    case "tick": {
      if (mode.kind !== "line" || !mode.playing) return state;
      const step = Math.min(mode.step + 1, action.length - 1);
      return {
        ...state,
        mode: { ...mode, step, playing: step < action.length - 1 },
      };
    }
    case "try":
      return { ...state, tab: "analysis", mode: { kind: "try" } };
    case "tried":
      if (mode.kind !== "try") return state;
      // An answer about a move that has since been taken back.
      if (action.tried.verdict || action.tried.failed) {
        if (mode.tried?.uci !== action.tried.uci) return state;
      }
      return { ...state, mode: { kind: "try", tried: action.tried } };
    case "backToGame":
      return { ...state, mode: { kind: "game" } };
  }
}
