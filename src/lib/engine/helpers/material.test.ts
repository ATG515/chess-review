import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { getMaterialLost } from "./material";

// White's rook on e1 can take a loose knight on e5.
const LOOSE_KNIGHT = "6k1/5ppp/8/4n3/8/8/5PPP/4R1K1 w - - 0 1";

const after = (fen: string, ...moves: string[]) => {
  const board = new Chess(fen);
  moves.forEach((move) => board.move(move));
  return board.fen();
};

describe("getMaterialLost", () => {
  it("is what the answer takes", () => {
    expect(
      getMaterialLost({
        fen: LOOSE_KNIGHT,
        move: "e1e3",
        bestLine: ["e1e5"],
        answer: ["e5g4", "h2h3", "g4e3", "f2e3"],
      })
    ).toBe(2);
  });

  it("isn't what could have been won", () => {
    expect(
      getMaterialLost({
        fen: LOOSE_KNIGHT,
        move: "g2g3",
        bestLine: ["e1e5"],
        answer: ["e5f3", "g1g2", "f3e1"],
      })
    ).toBe(5);
    expect(
      getMaterialLost({
        fen: LOOSE_KNIGHT,
        move: "g2g3",
        bestLine: ["e1e5"],
        answer: ["e5c6"],
      })
    ).toBe(0);
  });

  it("finishes a trade that the engine's line stops in", () => {
    const fen = "3r2k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1";
    expect(
      getMaterialLost({
        fen,
        move: "h2h3",
        bestLine: ["d2d8"],
        answer: ["d8d2"],
      })
    ).toBe(0);
  });

  it("counts a piece that was just taken and isn't taken back", () => {
    const earlier = "4k3/8/8/3n4/8/2N5/1P6/4K3 w - - 0 1";
    const fen = after(earlier, "e1e2", "d5c3");
    expect(
      getMaterialLost({
        fen,
        move: "e2e3",
        bestLine: ["b2c3"],
        answer: ["c3d5"],
        earlier,
      })
    ).toBe(3);
  });
});
