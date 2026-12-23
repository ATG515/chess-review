import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { GameRecord } from "@/core";
import type { GameToExplain } from "@/lib/explain";
import sampleGame from "@/lib/explain/fixtures/sampleGame.json";
import { boardFor } from "./boardFor";
import { commentOnMove } from "./commentary";
import { START } from "./reviewState";

/** A real 26-move game, read by the app's own engine. */
const sample = sampleGame as unknown as GameToExplain;

const boardAt = (toExplain: GameToExplain, ply: number, isShown: boolean) => {
  const { analysis, fens, uciMoves } = toExplain;
  const [line] = commentOnMove(toExplain, ply - 1).lines;
  const { san } = new Chess(fens[ply - 1]).move(uciMoves[ply - 1]);
  return boardFor({
    game: { moves: Array(ply).fill(san) as string[] } as GameRecord,
    analysis,
    comment: commentOnMove(toExplain, ply),
    verdictOn: () => undefined,
    state: { ...START, ply },
    fens,
    uciMoves,
    missed: isShown ? { bestMove: line.moves[0], line } : undefined,
  });
};

/** White plays f3 and misses e5, which attacks a bishop and a knight. */
const FORK = "3r1rk1/ppp2pp1/2nbpn1p/8/4PP2/2N1B3/PPP1BP1P/2K3RR w - - 1 15";
const missedFork = (): GameToExplain => {
  const chess = new Chess(FORK);
  chess.move("f3");
  const at = (moves: string[], cp: number, whiteWinChance: number) => ({
    lines: [{ moves, cp, whiteWinChance, depth: 20 }],
  });
  return {
    fens: [FORK, chess.fen()],
    uciMoves: ["f2f3"],
    userSide: "black",
    analysis: {
      ...sample.analysis,
      positions: [
        at(["e4e5", "d6e5", "f4e5", "c6e5"], 350, 78),
        at(["c6d4"], -10, 49),
      ],
      moves: [
        {
          ply: 1,
          side: "white",
          quality: "blunder",
          bestMove: "e4e5",
          winChanceBefore: 78,
          winChanceAfter: 49,
        },
      ],
    },
  };
};

describe("a better move that was missed", () => {
  it("is drawn with the pieces it would have attacked", () => {
    expect(boardAt(missedFork(), 1, true)).toMatchObject({
      missed: {
        from: "e4",
        to: "e5",
        piece: { color: "white", type: "pawn" },
      },
      arrows: expect.arrayContaining([
        { from: "e5", to: "d6", kind: "best" },
        { from: "e5", to: "f6", kind: "best" },
      ]) as unknown,
      rings: expect.arrayContaining([
        { square: "d6", kind: "danger" },
        { square: "f6", kind: "danger" },
      ]) as unknown,
    });
  });

  it("stays off the board until it may be shown", () => {
    const board = boardAt(missedFork(), 1, false);
    expect(board.missed).toBeUndefined();
    expect(board.arrows ?? []).toEqual([]);
    expect(board.rings ?? []).toEqual([]);
  });

  it("leaves what a move allowed on the board", () => {
    // 19. Qg3 lets the queen take the rook on a1.
    const hidden = boardAt(sample, 37, false);
    const shown = boardAt(sample, 37, true);
    expect(hidden.arrows).toEqual([{ from: "f6", to: "a1", kind: "threat" }]);
    expect(shown.arrows).toEqual(hidden.arrows);
    expect(shown.missed).toMatchObject({ from: "a5", to: "a6" });
  });

  it("only points at pieces that are still there", () => {
    // The moves that weren't the best in the busiest part of the game.
    for (const { ply, bestMove } of sample.analysis.moves.slice(20, 37)) {
      if (!bestMove || bestMove === sample.uciMoves[ply - 1]) continue;
      const { rings, missed } = boardAt(sample, ply, true);
      const after = new Chess(sample.fens[ply]);
      expect(missed).toMatchObject({ to: bestMove.slice(2, 4) });
      if (missed?.piece) expect(after.get(missed.to)).toBeUndefined();
      for (const { square, kind } of rings ?? []) {
        if (kind === "danger") expect(after.get(square)).toBeDefined();
      }
    }
  });
});
