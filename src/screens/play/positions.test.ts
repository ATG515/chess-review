import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { NORMAL_START, type PlayedMove, readStartPosition } from "@/lib/play";
import { findOpening, loadOpenings } from "../openingNames";
import { boardLabel, checkedKing, positionAt } from "./positions";

/** The moves as the session gives them. */
function play(...sans: string[]): { moves: PlayedMove[]; fens: string[] } {
  const chess = new Chess();
  const fens: string[] = [];
  const moves = sans.map((san, i): PlayedMove => {
    const move = chess.move(san);
    fens.push(chess.fen());
    return {
      by: i % 2 ? "computer" : "player",
      side: i % 2 ? "black" : "white",
      moveNumber: Math.floor(i / 2) + 1,
      san: move.san,
      uci: move.lan,
      from: move.from,
      to: move.to,
      piece: move.piece,
      captured: move.captured,
      promotion: move.promotion,
    };
  });
  return { moves, fens };
}

describe("positionAt", () => {
  it("gives every earlier position of a resumed game", () => {
    const { moves, fens } = play("e4", "d5", "exd5", "c6", "dxc6", "Nf6");
    expect(positionAt(NORMAL_START, moves, 0)).toBe(NORMAL_START);
    for (const [i, fen] of fens.entries()) {
      expect(positionAt(NORMAL_START, moves, i + 1)).toBe(fen);
    }
  });
});

describe("checkedKing", () => {
  it("finds the king in check, and only then", () => {
    const { moves, fens } = play("f3", "e5", "g4", "Qh4#");
    expect(checkedKing(fens[3], moves[3])).toBe("e1");
    expect(checkedKing(fens[2], moves[2])).toBeUndefined();
    expect(checkedKing(NORMAL_START, undefined)).toBeUndefined();
  });
});

describe("boardLabel", () => {
  it("says the last move and who is at the bottom", () => {
    const { moves } = play("e4", "c5");
    expect(boardLabel(moves[1], "black")).toBe(
      "Board after 1... c5, Black at the bottom"
    );
    expect(boardLabel(undefined, "white")).toBe(
      "Board at the start, White at the bottom"
    );
  });
});

describe("findOpening", () => {
  it("names the last known position, once the list is there", async () => {
    const { moves } = play("e4", "c5", "Nf3", "d6", "a4", "h5");
    const sans = moves.map(({ san }) => san);
    expect(findOpening(sans)).toBeUndefined();
    await loadOpenings();
    expect(findOpening(sans)?.family).toBe("Sicilian Defense");
  });
});

describe("a game pasted into one line", () => {
  it("can be read, because a text field drops line breaks", () => {
    const read = readStartPosition(
      '[Event "Live"] [Site "Chess.com"] [Result "*"] 1. e4 {[%clk 0:09:59]} 1... c5 2. Nf3 *'
    );
    expect(read).toMatchObject({ ok: true, sideToMove: "black" });
  });
});
