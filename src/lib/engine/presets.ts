/**
 * How much work the engine does on each position of a game.
 *
 * The effort is a fixed number of positions searched ("nodes"), not a depth or
 * a time, and the engine's memory is cleared before each position. That makes
 * the same game give the same numbers every time, on every device.
 *
 * Never combine results from different presets in one statistic: they can
 * disagree about the same move. If a value here changes, or the engine does,
 * raise that preset's number in ANALYSIS_VERSIONS so that saved results can be
 * told apart. Games are then checked again, which for "quick" can mean
 * thousands of them. A change to how moves are named needs no new number: see
 * `relabel`.
 */
export type AnalysisPreset = "quick" | "standard";

export const ANALYSIS_VERSIONS: Record<AnalysisPreset, number> = {
  quick: 1,
  standard: 2,
};

/** One look at a position. `multiPv` is how many lines share the effort. */
export interface Search {
  nodes: number;
  multiPv: number;
}

/**
 * The searches run one after the other, and each uses what the ones before it
 * found. The last one decides the score and the best move, so it looks at one
 * line only. Sharing the effort between three lines made more than twice as
 * many moves look good that weren't, or the other way round.
 */
export const ANALYSIS_PRESETS: Record<AnalysisPreset, Search[]> = {
  /** For Home and My games, where many games are checked at once. */
  quick: [{ nodes: 50_000, multiPv: 1 }],
  /** For a game that someone has opened. */
  standard: [
    { nodes: 150_000, multiPv: 3 },
    { nodes: 150_000, multiPv: 1 },
  ],
};
