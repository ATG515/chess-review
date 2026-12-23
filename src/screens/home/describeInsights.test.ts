import { describe, expect, it } from "vitest";
import type { GameRecord } from "@/core";
import type { Finding, MoveInGame } from "@/lib/stats";
import { describeExample, describeFinding } from "./describeInsights";

const game = {
  id: "chesscom:7",
  userSide: "black",
  white: { name: "Anna" },
  black: { name: "Player" },
} as Partial<GameRecord> as GameRecord;

const example = {
  game,
  ply: 2,
  moveNumber: 1,
  fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
  move: "h5",
  bestMove: "e7e5",
} as MoveInGame;

describe("describeFinding", () => {
  it("goes through the picked moves, and counts them all", () => {
    const other = { ...example, ply: 4 };
    const view = describeFinding({
      kind: "missed-chances",
      count: 2,
      of: 54,
      moves: [other, example],
      picked: [example],
    });
    expect(view).toMatchObject({
      countLabel: "of 54 chances missed",
      all: {
        label: "See all 2 missed chances",
        href: "/home/habits/missed-chances",
      },
    });
    expect(view.moves.map(({ ply }) => ply)).toEqual([2]);
  });

  it.each([
    [1.7, "Your rook moves go wrong 1.7 times as often as the rest."],
    [2.18, "Your rook moves go wrong twice as often as the rest."],
    [3.2, "Your rook moves go wrong 3 times as often as the rest."],
  ])("puts a rate of %s into words", (rate, title) => {
    const finding: Finding = {
      kind: "piece",
      piece: "rook",
      count: 15,
      of: 58,
      rate,
      otherRate: 1,
      moves: [],
      picked: [],
    };
    expect(describeFinding(finding).title).toBe(title);
  });
});

describe("describeExample", () => {
  it("shows the better move and links to the one played", () => {
    expect(describeExample(example)).toMatchObject({
      side: "black",
      played: "h5",
      better: { move: "e5", from: "e7", to: "e5" },
      opponent: "Anna",
      moveNumber: 1,
      href: "/games/chesscom%3A7?move=2",
    });
  });

  it("leaves out a better move that doesn't fit the board", () => {
    const broken = { ...example, bestMove: "a1a8" };
    expect(describeExample(broken).better).toBeUndefined();
  });
});
