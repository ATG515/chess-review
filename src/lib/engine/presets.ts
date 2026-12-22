/**
 * How much work the engine does on each position of a game.
 *
 * The effort is a fixed number of positions searched ("nodes"), not a depth or
 * a time, and the engine's memory is cleared before each one. That makes the
 * same game give the same numbers every time, on every device.
 *
 * Never combine results from different presets in one statistic: they can
 * disagree about the same move. If a value here changes, or the engine does,
 * raise ANALYSIS_VERSION so that saved results can be told apart.
 */
export const ANALYSIS_VERSION = 1;

export type AnalysisPreset = "quick" | "standard";

export const ANALYSIS_PRESETS: Record<
  AnalysisPreset,
  { nodes: number; multiPv: number }
> = {
  /** For Home and My games, where many games are checked at once. */
  quick: { nodes: 50_000, multiPv: 1 },
  /** For a game that someone has opened. */
  standard: { nodes: 150_000, multiPv: 3 },
};
