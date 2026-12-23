import { describe, expect, it } from "vitest";
import { DEFAULT_POSITION } from "chess.js";
import { parseEvaluationResults } from "./parseResults";

const BLACK_TO_MOVE =
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

describe("parseEvaluationResults", () => {
  it("keeps the engine's own order of lines", () => {
    // The search stopped before line 2 was updated at the new depth.
    const { lines, bestMove } = parseEvaluationResults(
      [
        "info depth 9 multipv 1 score cp 30 pv e2e4",
        "info depth 9 multipv 2 score cp 28 pv d2d4",
        "info depth 10 multipv 1 score cp 20 pv e2e4",
        "bestmove e2e4",
      ],
      DEFAULT_POSITION
    );

    expect(lines[0].pv[0]).toBe(bestMove);
    expect(lines.map((l) => l.cp)).toEqual([20, 28]);
  });

  it("never lists a move twice when the search stops halfway", () => {
    const { lines } = parseEvaluationResults(
      [
        "info depth 12 multipv 1 score cp -25 pv e7e6",
        "info depth 12 multipv 2 score cp -34 pv c7c5",
        "info depth 12 multipv 3 score cp -35 pv e7e5",
        "info depth 13 multipv 1 score cp -28 pv e7e5",
        "info depth 13 multipv 2 score cp -30 pv e7e6",
        "info depth 13 multipv 3 score cp -43 upperbound pv c7c5",
        "bestmove e7e5",
      ],
      BLACK_TO_MOVE
    );

    expect(lines.map((l) => l.pv[0])).toEqual(["e7e5", "e7e6", "c7c5"]);
    expect(lines.map((l) => l.cp)).toEqual([28, 30, 34]);
    expect(lines.map((l) => l.multiPv)).toEqual([1, 2, 3]);
  });

  it("puts the best move first when only its limit is known", () => {
    const { lines, bestMove } = parseEvaluationResults(
      [
        "info depth 12 multipv 1 score cp 30 pv e2e4",
        "info depth 12 multipv 2 score cp 28 pv d2d4",
        "info depth 12 multipv 3 score cp 20 pv g1f3",
        "info depth 13 multipv 1 score cp 40 lowerbound pv g1f3",
        "info depth 12 multipv 2 score cp 30 pv e2e4",
        "info depth 12 multipv 3 score cp 28 pv d2d4",
        "bestmove g1f3",
      ],
      DEFAULT_POSITION
    );

    expect(lines.map((l) => l.pv[0])).toEqual([bestMove, "e2e4", "d2d4"]);
  });

  it("ignores scores that are only a limit", () => {
    const { lines } = parseEvaluationResults(
      [
        "info depth 9 multipv 1 score cp 30 pv e2e4",
        "info depth 10 multipv 1 score cp 90 lowerbound pv e2e4",
      ],
      DEFAULT_POSITION
    );

    expect(lines[0].cp).toBe(30);
  });

  it("gives every score from White's side", () => {
    const { lines } = parseEvaluationResults(
      ["info depth 9 multipv 1 score cp 30 pv e7e5"],
      BLACK_TO_MOVE
    );

    expect(lines[0].cp).toBe(-30);
  });
});
