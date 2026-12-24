import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { LineEval, PositionEval } from "@/types/eval";
import { MoveClassification } from "@/types/enums";
import { getMovesClassification } from "./moveClassification";

type Score = { cp: number } | { mate: number };

const toLine = (move: string, score: Score, at: number): LineEval => ({
  pv: [move],
  depth: 13,
  multiPv: at + 1,
  ...score,
});

/** Names one move. Scores are from White's side, as in the app. */
const nameMove = (
  fen: string,
  move: string,
  lines: Record<string, Score>,
  after: Score,
  previous?: { fen: string; move: string }
) => {
  const board = new Chess(fen);
  board.move(move);
  const before: PositionEval = {
    bestMove: Object.keys(lines)[0],
    lines: Object.entries(lines).map(([uci, score], at) =>
      toLine(uci, score, at)
    ),
  };
  const positions = [before, { lines: [toLine("a1a1", after, 0)] }];
  const fens = [fen, board.fen()];
  const moves = [move];
  if (previous) {
    positions.unshift(before);
    fens.unshift(previous.fen);
    moves.unshift(previous.move);
  }
  return getMovesClassification(positions, moves, fens).at(-1)!
    .moveClassification;
};

const ROOK_SACRIFICE =
  "5r2/b3q1pk/Q2pp2p/1p2p3/1P2P3/P4N1P/5PP1/2R3K1 b - - 0 26";

describe("brilliant", () => {
  it("is a sound sacrifice in an open game", () => {
    expect(
      nameMove(
        ROOK_SACRIFICE,
        "f8f3",
        { f8f3: { cp: -450 }, e7d7: { cp: 0 } },
        { cp: -500 }
      )
    ).toBe(MoveClassification.Splendid);
  });

  it("isn't given when another move wins as well", () => {
    expect(
      nameMove(
        ROOK_SACRIFICE,
        "f8f3",
        { f8f3: { cp: -900 }, e7d7: { cp: -700 } },
        { cp: -900 }
      )
    ).toBe(MoveClassification.Best);
  });

  it("isn't given for a sacrifice that doesn't work", () => {
    expect(
      nameMove(
        ROOK_SACRIFICE,
        "f8f3",
        { e7d7: { cp: 0 }, f8f3: { cp: 400 } },
        { cp: 400 }
      )
    ).toBe(MoveClassification.Blunder);
  });
});

describe("great", () => {
  // The knight can take a loose bishop, or do something quiet.
  const LOOSE = "4k3/pp6/8/3b4/8/2N5/PP6/4K3 w - - 0 1";

  it("is the only good move", () => {
    expect(
      nameMove(
        LOOSE,
        "c3b5",
        { c3b5: { cp: 0 }, e1d2: { cp: -400 } },
        { cp: 0 }
      )
    ).toBe(MoveClassification.Perfect);
  });

  it("isn't taking a piece that is simply there", () => {
    expect(
      nameMove(
        LOOSE,
        "c3d5",
        { c3d5: { cp: 500 }, e1d2: { cp: 0 } },
        { cp: 500 }
      )
    ).toBe(MoveClassification.Best);
  });

  it.each([
    [
      "White",
      "7k/8/8/8/8/8/4PP2/6K1 w - - 0 1",
      "g1g2",
      { g1g2: { cp: 0 }, g1h1: { mate: -3 } },
    ],
    [
      "Black",
      "6k1/4pp2/8/8/8/8/8/7K b - - 0 1",
      "g8g7",
      { g8g7: { cp: 0 }, g8h8: { mate: 3 } },
    ],
  ])("is the only move that stops checkmate, for %s", (_, fen, move, lines) => {
    expect(nameMove(fen, move, lines, { cp: 0 })).toBe(
      MoveClassification.Perfect
    );
  });
});

it("calls missing a short checkmate an inaccuracy, however much is left", () => {
  const fen = "7k/8/8/8/8/8/4PP2/QR4K1 w - - 0 1";
  const lines = { a1a7: { mate: 2 }, g1g2: { cp: 1500 } };
  expect(nameMove(fen, "g1g2", lines, { cp: 1500 })).toBe(
    MoveClassification.Inaccuracy
  );
  expect(nameMove(fen, "g1g2", lines, { mate: 4 })).toBe(
    MoveClassification.Excellent
  );
});

it("keeps a named gambit as theory", () => {
  // The Tennison Gambit: 1. e4 d5 2. Nf3.
  const fen = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
  expect(nameMove(fen, "g1f3", { e4d5: { cp: 60 } }, { cp: -110 })).toBe(
    MoveClassification.Opening
  );
});
