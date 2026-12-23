import { describe, expect, it } from "vitest";
import type { PositionEval } from "@/types/eval";
import { computeAccuracy } from "./accuracy";
import { computeEstimatedElo } from "./estimateElo";

/** Boards with these scores, in hundredths of a pawn from White's side. */
const boards = (...scores: number[]): PositionEval[] =>
  scores.map((cp) => ({ lines: [{ pv: [], cp, depth: 10, multiPv: 1 }] }));

describe("a game that Black starts", () => {
  // Black loses a rook with the first move, and White then plays on well.
  const positions = boards(0, 500, 500, 500, 500);

  it("blames the side that made the mistake", () => {
    const accuracy = computeAccuracy(positions, true);
    expect(accuracy.white).toBeCloseTo(100);
    expect(accuracy.black).toBeLessThan(90);

    const elo = computeEstimatedElo(positions, 1000, 1000, true)!;
    expect(elo.white).toBeGreaterThan(elo.black);
  });

  it("mirrors the same game with White to start", () => {
    const mirrored = computeAccuracy(boards(0, -500, -500, -500, -500));
    const accuracy = computeAccuracy(positions, true);
    expect(accuracy.white).toBeCloseTo(mirrored.black);
    expect(accuracy.black).toBeCloseTo(mirrored.white);
  });
});

it("gives a number for a game of one move", () => {
  const positions = boards(20, 20);
  expect(computeAccuracy(positions)).toEqual({ white: 100, black: 100 });
  expect(computeEstimatedElo(positions)).toBeUndefined();
});
