import { Color, Move } from "chess.js";
import type { AnalysedPosition, EngineLine } from "@/core";
import { play } from "./position";
import { MoveToExplain, Standing } from "./types";

/** The one place that reads the engine's format. */
export interface MoveContext {
  move: Move;
  /** The side that played the move. */
  mover: Color;
  /** The engine's best line before the move. Starts with the best move. */
  best: string[];
  /** The engine's best line after the move. Starts with the reply. */
  reply: string[];
  /** Moves until the mover gives checkmate. Negative if they get mated. */
  mateBefore?: number;
  mateAfter?: number;
  previous?: Move;
}

/** Moves until this side gives checkmate. Negative if they get mated. */
export const mateFor = (
  line: EngineLine | undefined,
  color: Color
): number | undefined =>
  line?.mate === undefined ? undefined : line.mate * (color === "w" ? 1 : -1);

export const winChanceFor = (line: EngineLine, color: Color): number => {
  const white = line.whiteWinChance;
  return color === "w" ? white : 100 - white;
};

/** Win chance the move gave away, in percentage points. Never below zero. */
export const winChanceLost = (
  before: AnalysedPosition,
  after: AnalysedPosition,
  mover: Color
): number =>
  Math.max(
    0,
    winChanceFor(before.lines[0], mover) - winChanceFor(after.lines[0], mover)
  );

export const getContext = (
  toExplain: MoveToExplain
): MoveContext | undefined => {
  const { fen, before, after, previous } = toExplain;
  const move = play(fen, toExplain.move);
  if (!move) return undefined;

  return {
    move,
    mover: move.color,
    best: before.lines[0]?.moves ?? [],
    reply: after.lines[0]?.moves ?? [],
    mateBefore: mateFor(before.lines[0], move.color),
    mateAfter: mateFor(after.lines[0], move.color),
    previous: previous && play(previous.fen, previous.move),
  };
};

export const standingFor = (line: EngineLine, color: Color): Standing => {
  const chance = winChanceFor(line, color);
  if (chance >= 80) return "winning";
  if (chance >= 60) return "ahead";
  if (chance > 40) return "level";
  if (chance > 20) return "behind";
  return "losing";
};
