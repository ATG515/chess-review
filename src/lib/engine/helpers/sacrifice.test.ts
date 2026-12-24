import { describe, expect, it } from "vitest";
import {
  getFreeMaterial,
  isPlainRescue,
  isSacrifice,
  isTrade,
} from "./sacrifice";

describe("sacrifices", () => {
  it.each([
    [
      "a knight for a pawn, in the Opera Game",
      "rn2kb1r/p3qppp/2p2n2/1p2p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq - 0 10",
      "c3b5",
    ],
    [
      "a queen to open the last rank, in the Opera Game",
      "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
      "b3b8",
    ],
    [
      "a rook for a knight that guards the king",
      "5r2/b3q1pk/Q2pp2p/1p2p3/1P2P3/P4N1P/5PP1/2R3K1 b - - 0 26",
      "f8f3",
    ],
    [
      "a bishop for the last pawn",
      "8/2P2p1p/1K4p1/4b1P1/3k4/p6P/8/8 b - - 0 45",
      "e5c7",
    ],
    [
      "a queen when a knight is in danger too, in the Game of the Century",
      "r3r1k1/pp3pbp/1qp3p1/2B5/2BP2b1/Q1n2N2/P4PPP/3R1K1R b - - 3 17",
      "g4e6",
    ],
    [
      "a queen that three pawns and pieces can take, in Marshall's gold coins game",
      "5rk1/pp4pp/4p3/2R3Q1/3n4/2q4r/P1P2PPP/5RK1 b - - 1 23",
      "c3g3",
    ],
    [
      "a rook for a knight, while a rook that is pinned hangs elsewhere, in the Opera Game",
      "3rkb1r/p2nqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/2KR3R w k - 3 13",
      "d1d7",
    ],
  ])("sees %s", (_, fen, move) => {
    expect(isSacrifice(fen, move)).toBe(true);
  });

  it.each([
    [
      "taking a bishop",
      "rnb1k1nr/2qp1p2/2p2b2/p3pN1p/3PP1p1/p3B1P1/1PPQNPBP/3R1RK1 w kq - 0 18",
      "b2a3",
    ],
    [
      "a new queen that is traded for a rook",
      "8/2p5/1pk5/p4R2/P1P5/1P4p1/4Kp2/6r1 b - - 3 55",
      "f2f1q",
    ],
    [
      "moving away and attacking the queen",
      "1k5r/p1p3b1/1p6/4p1N1/2Pp1nNp/1P6/PB1r3P/4R1RK w - - 3 31",
      "b2c1",
    ],
    [
      "letting a bishop go while taking a rook",
      "2kr4/ppp2ppp/8/8/1bP3P1/1PBP4/P1K1rP2/R6R w - - 1 20",
      "c2d1",
    ],
    [
      "a trade of knights that loses a pawn",
      "r2qkb1r/ppp2ppp/2np1n2/3Pp3/2B1P1b1/2N2N2/PPP2PPP/R1BQK2R b KQkq - 0 6",
      "c6d4",
    ],
    [
      "losing a rook to a check that attacks it",
      "4k3/8/8/8/8/8/2n5/R3K3 w - - 0 1",
      "e1d2",
    ],
    [
      "leaving one of two pieces that a pawn attacks",
      "4k3/8/8/3p4/2N1R3/8/8/4K3 w - - 0 1",
      "e4e5",
    ],
  ])("isn't fooled by %s", (_, fen, move) => {
    expect(isSacrifice(fen, move)).toBe(false);
  });
});

describe("free material", () => {
  it.each([
    [
      "nothing for a quiet move",
      "4k3/8/8/3n4/8/8/3R4/4K3 w - - 0 1",
      "d2d4",
      0,
    ],
    ["a loose piece", "4k3/8/8/3n4/8/8/3R4/4K3 w - - 0 1", "d2d5", 3],
    ["a new queen", "4k3/P7/8/8/8/8/8/4K3 w - - 0 1", "a7a8q", 8],
    [
      "nothing in an even trade",
      "4k3/8/4p3/3n4/8/2N5/8/4K3 w - - 0 1",
      "c3d5",
      0,
    ],
  ])("counts %s", (_, fen, move, pawns) => {
    expect(getFreeMaterial(fen, move)).toBe(pawns);
  });
});

describe("moves that anyone would play", () => {
  // A pawn attacks the bishop on h4, which has one safe square.
  const ATTACKED =
    "r2qk2r/pppb1p2/2nbpn1p/6p1/3P3B/P1NB1N2/1PP2PPP/R2Q1RK1 w kq - 0 11";

  it("knows a bishop that just gets out of danger", () => {
    expect(isPlainRescue(ATTACKED, "h4g3", ["d4d5", "f1e1"])).toBe(true);
    expect(isPlainRescue(ATTACKED, "f1e1", ["d4d5", "h4g3"])).toBe(false);
  });

  it("keeps a rescue where the square mattered", () => {
    // The queen can go to several safe squares.
    const fen = "4k3/8/8/2p5/3Q4/8/8/4K3 w - - 0 1";
    expect(isPlainRescue(fen, "d4e5", ["e1d2"])).toBe(true);
    expect(isPlainRescue(fen, "d4e5", ["d4f4", "e1d2"])).toBe(false);
  });

  it("knows a trade", () => {
    const fen = "4kr2/8/4p3/3n4/8/2N5/8/4KR2 w - - 0 1";
    expect(isTrade(fen, "f1f8")).toBe(true);
    expect(isTrade(fen, "c3d5")).toBe(true);
    expect(isTrade(fen, "c3b5")).toBe(false);
  });
});
