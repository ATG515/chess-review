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
  quick: 2,
  standard: 3,
};

/** One look at a position. `multiPv` is how many lines share the effort. */
export interface Search {
  nodes: number;
  multiPv: number;
}

/**
 * The searches run one after the other, and each uses what the ones before it
 * found. The last one decides the score and the best move, so it looks at one
 * line only. With the effort shared between three lines, twice as many good
 * moves were called bad, or bad ones good.
 */
export const ANALYSIS_PRESETS: Record<AnalysisPreset, Search[]> = {
  /** For Home and Review games, where many games are checked at once. */
  quick: [{ nodes: 150_000, multiPv: 1 }],
  /** For a game that someone has opened. */
  standard: [
    { nodes: 150_000, multiPv: 3 },
    { nodes: 150_000, multiPv: 1 },
  ],
};

/**
 * A longer look at the few moves that are great or brilliant, or nearly. Those
 * names hang on small differences. In 240 Lichess games, judged by a much
 * stronger engine, it took the greats that really were the only good move from
 * 89% to 93%, and found more of them. It reads about 6 boards in a game. Half
 * as long found fewer, and blunders didn't need it.
 */
export const CLOSE_CALL_SEARCHES: Partial<Record<AnalysisPreset, Search[]>> = {
  standard: [
    { nodes: 600_000, multiPv: 3 },
    { nodes: 600_000, multiPv: 1 },
  ],
};
