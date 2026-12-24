import { expect, it } from "vitest";
import type { AnalysedPosition, GameAnalysis } from "@/core";
import { relabel } from "./relabel";

const position = (move: string, cp: number): AnalysedPosition => ({
  lines: [{ moves: [move], cp, depth: 13, whiteWinChance: 50 }],
});

// 1. e4 d5 2. h3, after which Black simply takes a pawn.
const PLAYERS = {
  source: "chesscom",
  white: { name: "Ann" },
  black: { name: "Bo" },
} as const;
const GAME = { ...PLAYERS, moves: ["e4", "d5", "h3", "dxe4"] };
const ANALYSIS: GameAnalysis = {
  gameId: "pgn:1",
  preset: "standard",
  version: 1,
  analysedAt: "2026-12-23T00:00:00Z",
  positions: [
    position("e2e4", 30),
    position("e7e5", 30),
    position("e4d5", 60),
    {
      lines: [...position("d5e4", -90).lines, ...position("a7a6", 60).lines],
    },
    position("b1c3", -90),
  ],
  moves: (["white", "black", "white", "black"] as const).map((side, i) => ({
    ply: i + 1,
    side,
    quality: "brilliant",
    bestMove: ["e2e4", "e7e5", "e4d5", "d5e4"][i],
    winChanceBefore: 50,
    winChanceAfter: 50,
  })),
  accuracy: { white: 90, black: 90 },
};

it("names the moves again and leaves everything else alone", () => {
  const { moves, ...rest } = relabel(GAME, ANALYSIS);
  const { moves: before, ...restBefore } = ANALYSIS;

  expect(moves.map(({ quality }) => quality)).toEqual([
    "book",
    "book",
    "mistake",
    "best",
  ]);
  expect(rest).toEqual(restBefore);
  expect(moves.map(({ bestMove }) => bestMove)).toEqual(
    before.map(({ bestMove }) => bestMove)
  );
});

it("gives back an analysis that doesn't fit the game", () => {
  expect(relabel({ ...PLAYERS, moves: ["e4"] }, ANALYSIS)).toBe(ANALYSIS);
  expect(
    relabel({ ...PLAYERS, moves: ["e4", "d5", "h3", "Qh8"] }, ANALYSIS)
  ).toBe(ANALYSIS);
});
