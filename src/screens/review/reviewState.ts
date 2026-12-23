import type { Square } from "chess.js";
import type { AnalysedPosition, MoveQuality } from "@/core";
import type { TryExplanation } from "@/lib/explain";

export interface Played {
  uci: string;
  san: string;
  /** The board after it. */
  fen: string;
  from: Square;
  to: Square;
}

export interface Tried extends Played {
  /** Missing while the engine is still looking at it. */
  verdict?: {
    explanation: TryExplanation;
    quality: MoveQuality;
    after: AnalysedPosition;
  };
  /** The engine couldn't judge it. */
  failed?: boolean;
}

/** Moves of your own, played from a board of the game. */
export interface Path {
  /** How many of the game's moves come before them. */
  base: number;
  moves: Played[];
  /** How many of them are on the board, from 1. */
  step: number;
}

/** What the board is being used for. */
export type Mode =
  | { kind: "game" }
  /** Playing through one of the engine's lines. */
  | {
      kind: "line";
      /** How many of the game's moves come before the line. */
      base: number;
      /** The line starts after these moves of your own. */
      path?: Path;
      index: number;
      step: number;
      playing: boolean;
    }
  /** Finding a better move than the one played. */
  | { kind: "try"; tried?: Tried }
  | { kind: "explore"; path: Path };

/** The moves of your own that are on the board or under the line. */
export const pathOf = (mode: Mode): Path | undefined =>
  mode.kind === "explore" || mode.kind === "line" ? mode.path : undefined;

/** Which board of the game is showing, or was left for other moves. */
export function boardOfGame({ ply, mode }: ReviewState): number {
  switch (mode.kind) {
    case "game":
      return ply;
    case "try":
      return ply - 1;
    case "line":
      return mode.base;
    case "explore":
      return mode.path.base;
  }
}

/** Adds a move to your own. Playing the one that follows already only steps. */
export function addToPath({ base, moves, step }: Path, move: Played): Path {
  const kept =
    moves[step]?.uci === move.uci ? moves : [...moves.slice(0, step), move];
  return { base, moves: kept, step: step + 1 };
}

export interface ReviewState {
  /** The move being looked at. 0 is the start of the game. */
  ply: number;
  mode: Mode;
  tab: "overview" | "analysis";
}

export type ReviewAction =
  | { type: "goTo"; ply: number }
  | { type: "tab"; tab: ReviewState["tab"] }
  | {
      type: "openLine";
      index: number;
      base: number;
      path?: Path;
      /** Opens at this move. Left out, the line plays from its start. */
      step?: number;
    }
  | { type: "closeLine" }
  | { type: "lineStep"; step: number }
  | { type: "playPause"; length: number }
  | { type: "tick"; length: number }
  | { type: "try" }
  | { type: "tried"; tried: Tried }
  | { type: "explore"; path: Path }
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
        mode: {
          kind: "line",
          base: action.base,
          path: action.path,
          index: action.index,
          step: action.step ?? 0,
          playing: action.step === undefined,
        },
      };
    case "closeLine": {
      const path = pathOf(mode);
      return {
        ...state,
        mode: path ? { kind: "explore", path } : { kind: "game" },
      };
    }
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
    case "explore":
      return {
        ...state,
        tab: "analysis",
        mode: { kind: "explore", path: action.path },
      };
    case "backToGame":
      return { ...state, mode: { kind: "game" } };
  }
}
