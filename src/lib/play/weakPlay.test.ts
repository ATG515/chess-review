import { describe, expect, it } from "vitest";
import { chooseWeakMove, MoveScore, readMoveScores } from "./weakPlay";

/** Evenly spread values between 0 and 1, the same on every run. */
const createRandom = () => {
  let seed = 7;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
};

const countChoices = (
  scores: MoveScore[],
  rating: number,
  lastMoveTo?: string
) => {
  const random = createRandom();
  const counts: Record<string, number> = {};
  for (let i = 0; i < 2000; i++) {
    const move = chooseWeakMove(scores, { rating, lastMoveTo, random })!;
    counts[move] = (counts[move] ?? 0) + 1;
  }
  return counts;
};

const SCORES: MoveScore[] = [
  { move: "e2e4", cp: 40 },
  { move: "d2d4", cp: 10 },
  { move: "a2a3", cp: -60 },
  { move: "g2g4", cp: -400 },
  { move: "f2f3", mate: -2 },
];

describe("choosing a weaker move", () => {
  it("prefers good moves, and blunders less at a higher rating", () => {
    const beginner = countChoices(SCORES, 600);
    const casual = countChoices(SCORES, 800);

    expect(beginner.e2e4).toBeGreaterThan(beginner.a2a3);
    expect(beginner.a2a3).toBeGreaterThan(beginner.g2g4);
    expect(beginner.g2g4).toBeGreaterThan(0);
    expect(casual.g2g4).toBeLessThan(beginner.g2g4);
  });

  it("notices a recapture more than other moves", () => {
    const without = countChoices(SCORES, 600);
    const withRecapture = countChoices(SCORES, 600, "d4");
    expect(withRecapture.d2d4).toBeGreaterThan(without.d2d4);
  });

  it("finishes a won game instead of wandering", () => {
    const { h1h8, h1h2 = 0 } = countChoices(
      [
        { move: "h1h8", mate: 1 },
        { move: "h1h2", cp: 1500 },
      ],
      600
    );
    expect(h1h8).toBeGreaterThan(h1h2 * 10);
  });

  it("has an answer for one move, and none for no moves", () => {
    expect(chooseWeakMove([{ move: "a1a2", mate: -1 }], { rating: 600 })).toBe(
      "a1a2"
    );
    expect(chooseWeakMove([], { rating: 600 })).toBeUndefined();
  });
});

describe("reading the engine's scores", () => {
  it("uses the deepest search that covered every move", () => {
    expect(
      readMoveScores([
        "info depth 1 seldepth 2 multipv 1 score cp 30 nodes 9 pv e2e4 e7e5",
        "info depth 1 seldepth 2 multipv 2 score cp 5 nodes 9 pv a7a8q",
        "info depth 2 seldepth 3 multipv 1 score cp 50 lowerbound nodes 30 pv e2e4",
        "info depth 2 seldepth 3 multipv 1 score mate -3 nodes 40 pv e2e4",
        "info depth 2 seldepth 3 multipv 2 score cp 12 nodes 40 pv a7a8q b8a8",
        "info depth 3 seldepth 4 multipv 1 score cp 99 nodes 90 pv e2e4",
        "bestmove e2e4",
      ])
    ).toEqual([
      { move: "e2e4", mate: -3 },
      { move: "a7a8q", cp: 12 },
    ]);
  });
});
