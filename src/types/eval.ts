import type { Levels } from "@/lib/engine/helpers/findChance";
import { EngineName, MoveClassification } from "./enums";
import { AnalysisPreset } from "@/lib/engine/presets";

export interface PositionEval {
  bestMove?: string;
  moveClassification?: MoveClassification;
  opening?: string;
  /** The engine has taken its longer look, so it needn't again. */
  hadLongerLook?: boolean;
  lines: LineEval[];
}

export interface LineEval {
  pv: string[];
  cp?: number;
  mate?: number;
  depth: number;
  multiPv: number;
}

export interface Accuracy {
  white: number;
  black: number;
}

export interface EstimatedElo {
  white: number;
  black: number;
}

export interface EngineSettings {
  engine: EngineName;
  version: number;
  preset: AnalysisPreset;
  date: string;
}

export interface GameEval {
  positions: PositionEval[];
  accuracy: Accuracy;
  estimatedElo?: EstimatedElo;
  settings: EngineSettings;
}

export interface EvaluateGameParams {
  fens: string[];
  uciMoves: string[];
  preset?: AnalysisPreset;
  setEvaluationProgress?: (value: number) => void;
  playersRatings?: { white?: number; black?: number };
  /** The ratings on one scale, for naming the moves. See `getLevels`. */
  levels?: Levels;
  workersNb?: number;
  /**
   * Positions already read, by FEN. New ones are added as they finish, so
   * passing the same map again carries on instead of starting over. Never mix
   * presets in one map.
   */
  finished?: Map<string, PositionEval>;
  onPosition?: (done: number, total: number) => void;
}
