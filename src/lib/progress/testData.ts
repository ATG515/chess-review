import type { GameAnalysis, GameId, GameRecord } from "@/core";
import { ANALYSIS_VERSIONS, AnalysisPreset } from "@/lib/engine/presets";

/** A short game with everything Chess.com puts in its PGNs. */
export const makeGame = (
  id: GameId,
  change: Partial<GameRecord> = {}
): GameRecord => ({
  id,
  source: "chesscom",
  account: { site: "chesscom", username: "Anna" },
  userSide: "white",
  white: { name: "Anna", rating: 1036 },
  black: { name: "Ben", rating: 1012 },
  winner: "white",
  ending: "checkmate",
  endedAt: "2026-12-02T07:36:48Z",
  timeClass: "rapid",
  timeControl: "600",
  rated: true,
  opening: { eco: "C20", name: "King's Pawn Opening", family: "King's Pawn" },
  moves: ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"],
  clocks: [598.3, 597, 590.1, 580.9, 577, 560, 570.4],
  finalFen:
    "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4",
  pgn: `[Event "Live Chess"]
[Site "Chess.com"]
[White "Anna"]
[Black "Ben"]
[Result "1-0"]
[CurrentPosition "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4"]

1. e4 {[%clk 0:09:58.3]} 1... e5 {[%clk 0:09:57]} 2. Bc4 {[%clk 0:09:50.1]} 2... Nc6 {[%clk 0:09:40.9]} 3. Qh5 {[%clk 0:09:37]} 3... Nf6 {[%clk 0:09:20]} 4. Qxf7# {[%clk 0:09:30.4]} 1-0
`,
  url: "https://www.chess.com/game/live/1",
  ...change,
});

/** Enough of an analysis for saving and fetching. */
export const makeAnalysis = (
  gameId: GameId,
  preset: AnalysisPreset = "quick",
  version = ANALYSIS_VERSIONS[preset]
): GameAnalysis => ({
  gameId,
  preset,
  version,
  analysedAt: "2026-12-22T12:00:00.000Z",
  positions: [
    { lines: [{ moves: ["e2e4"], depth: 16, whiteWinChance: 50, cp: 0 }] },
    { lines: [{ moves: ["a7a8q"], depth: 12, whiteWinChance: 0, mate: -3 }] },
  ],
  moves: [
    {
      ply: 1,
      side: "white",
      quality: "blunder",
      bestMove: "e2e4",
      winChanceBefore: 50,
      winChanceAfter: 0,
    },
  ],
  accuracy: { white: 71.4, black: 88 },
});
