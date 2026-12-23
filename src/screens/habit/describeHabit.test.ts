import { describe, expect, it } from "vitest";
import type { GameRecord } from "@/core";
import type { Finding, MoveInGame } from "@/lib/stats";
import {
  describeHabit,
  describeMove,
  isHabit,
  nameMistakes,
} from "./describeHabit";

const createMove = (id: string, change: Partial<MoveInGame> = {}) =>
  ({
    game: {
      id,
      userSide: "black",
      winner: "white",
      white: { name: "Anna" },
      black: { name: "Player" },
      endedAt: new Date(2026, 11, 19, 12).toISOString(),
    } as Partial<GameRecord> as GameRecord,
    ply: 2,
    moveNumber: 1,
    fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    move: "h5",
    bestMove: "e7e5",
    ...change,
  }) as MoveInGame;

const now = new Date(2026, 11, 23);

describe("describeHabit", () => {
  it("counts the moves and their games, and offers the picked ones", () => {
    const moves = [
      createMove("chesscom:1"),
      createMove("chesscom:1", { ply: 8 }),
      createMove("chesscom:2", { bestMove: undefined }),
    ];
    expect(
      describeHabit({
        kind: "missed-chances",
        count: 3,
        of: 9,
        moves,
        picked: moves.slice(0, 2),
      })
    ).toMatchObject({
      headline: { first: "3 missed chances", second: "in 2 games." },
      practise: {
        label: "Practise 2 of them",
        href: "/practice?habit=missed-chances",
      },
    });
  });

  it("names the piece, with or without the count", () => {
    const finding: Finding = {
      kind: "piece",
      piece: "rook",
      count: 15,
      of: 58,
      rate: 2,
      otherRate: 1,
      moves: [],
      picked: [],
    };
    expect(nameMistakes(finding)).toBe("15 rook blunders");
    expect(nameMistakes(finding, false)).toBe("Rook blunders");
  });
});

describe("describeMove", () => {
  it("says which game and which move, and opens it there", () => {
    expect(
      describeMove(createMove("chesscom:7"), "missed-chances", now)
    ).toMatchObject({
      side: "black",
      played: "h5",
      better: { move: "e5", from: "e7", to: "e5" },
      opponent: "Anna",
      source: "Move 1, 19 Dec",
      result: "loss",
      href: "/games/chesscom%3A7?move=2&habit=missed-chances",
    });
  });

  it("still shows a move without a usable better one", () => {
    const broken = createMove("chesscom:7", { bestMove: "a1a8" });
    expect(describeMove(broken, "rushed", now).better).toBeUndefined();
  });
});

it("knows a habit from anything else in an address", () => {
  expect(isHabit("rushed")).toBe(true);
  expect(isHabit("toString")).toBe(false);
  expect(isHabit(undefined)).toBe(false);
});
