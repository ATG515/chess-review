import { expect, it } from "vitest";
import { capturedBy } from "./captured";

it("finds nothing at the start", () => {
  const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  expect(capturedBy(fen, "white")).toEqual({ pieces: [], ahead: 0 });
});

it("lists what each side took, and who is ahead", () => {
  const fen = "r5k1/ppp2pp1/3p1q1p/P2P4/6b1/3B1NQ1/P1P3PP/R5K1 b - - 1 19";
  expect(capturedBy(fen, "black").pieces).toEqual([
    "pawn",
    "pawn",
    "knight",
    "bishop",
    "rook",
  ]);
  expect(capturedBy(fen, "white").ahead).toBe(2);
  expect(capturedBy(fen, "black").ahead).toBe(0);
});

it("doesn't count a promoted pawn as taken", () => {
  const fen = "3qkq2/8/8/8/8/8/PPPPPPPP/RNBQKBNR w KQ - 0 1";
  expect(
    capturedBy(fen, "white").pieces.filter((type) => type === "pawn")
  ).toHaveLength(7);
});
