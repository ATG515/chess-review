import type { AnalysisPreset } from "@/lib/engine/presets";
import type { GameId, Side } from "./game";

/**
 * The shared shape of an engine's reading of a game.
 *
 * Scores are always from White's side. Win chances are 0 to 100 and always say
 * whose they are. A "ply" is one move by one player, counted from 1, so
 * `positions[ply]` is the board after `moves[ply - 1]` and `positions[0]` is
 * the starting board.
 */

/**
 * Best first. "mistake" is called a miss on screen: something was overlooked.
 * Its name here stays, because saved games and label corrections hold it.
 */
export const MOVE_QUALITIES = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
  "forced",
  "book",
  // Saved games hold a move's place in this list, so new kinds go last. The
  // next place, 10, is taken: some saved games hold it for what is a mistake.
] as const;

export type MoveQuality = (typeof MOVE_QUALITIES)[number];

/** Exactly one of `cp` (hundredths of a pawn) and `mate` (moves) is set. */
export interface EngineScore {
  cp?: number;
  mate?: number;
}

export interface EngineLine extends EngineScore {
  /** The moves in engine notation, for example "e2e4". */
  moves: string[];
  depth: number;
  /** White's chance of winning, 0 to 100. */
  whiteWinChance: number;
}

export interface AnalysedPosition {
  /** Best first. One line in a quick check, up to three in a full one. */
  lines: EngineLine[];
}

export interface AnalysedMove {
  ply: number;
  side: Side;
  quality: MoveQuality;
  /** What the engine would have played, in engine notation. */
  bestMove?: string;
  /** The mover's own chance of winning before and after the move. */
  winChanceBefore: number;
  winChanceAfter: number;
}

export interface GameAnalysis {
  gameId: GameId;
  /** Never mix presets or versions in one statistic. */
  preset: AnalysisPreset;
  version: number;
  analysedAt: string;
  positions: AnalysedPosition[];
  moves: AnalysedMove[];
  /** 0 to 100, one decimal. */
  accuracy: Record<Side, number>;
  /** The rating each side seemed to play at in this one game. A rough guess. */
  playedLike?: Record<Side, number>;
}
