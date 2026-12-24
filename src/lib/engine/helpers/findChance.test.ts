import { describe, expect, it } from "vitest";
import { getFindChance, getLevels } from "./findChance";

describe("getLevels", () => {
  const white = { name: "Ann", rating: 600 };
  const black = { name: "Bo", rating: 2700 };

  it("puts Chess.com's ratings on Lichess's scale", () => {
    expect(getLevels({ source: "chesscom", white, black })).toEqual({
      white: 904,
      black: 2700,
    });
  });

  it("leaves Lichess's own ratings and missing ones alone", () => {
    expect(getLevels({ source: "lichess", white, black })).toEqual({
      white: 600,
      black: 2700,
    });
    expect(getLevels({ source: "pgn", white: { name: "Ann" }, black })).toEqual(
      { white: undefined, black: 2700 }
    );
  });
});

describe("getFindChance", () => {
  // The knight can take a loose bishop, or do something quiet.
  const FEN = "4k3/pp6/8/3b4/8/2N5/PP6/4K3 w - - 0 1";
  const chanceOf = (move: string, level: number) =>
    getFindChance(FEN, move, level, 20, 0);

  it("grows with the player's level", () => {
    expect(chanceOf("c3b5", 1000)).toBeLessThan(chanceOf("c3b5", 2000));
  });

  it("is higher for taking a piece than for a quiet move", () => {
    expect(chanceOf("c3d5", 1000)).toBeGreaterThan(chanceOf("c3b5", 1000));
  });

  it("stays the same beyond the levels it was fitted to", () => {
    expect(chanceOf("c3b5", 100)).toBe(chanceOf("c3b5", 800));
    expect(chanceOf("c3b5", 2900)).toBe(chanceOf("c3b5", 2500));
  });
});
