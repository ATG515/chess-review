import { Chess } from "chess.js";
import { expect, it } from "vitest";
import { type BoardPiece, fromXY, nextPieces, SQUARES, toXY } from "./position";

const setUp = (fen?: string) => {
  const chess = new Chess(fen);
  let id = 0;
  const newId = () => ++id;
  let pieces: BoardPiece[] = nextPieces([], chess.fen(), newId).pieces;
  return {
    at: (square: string) => pieces.find((p) => p.square === square),
    play: (san: string) => {
      chess.move(san);
      const next = nextPieces(pieces, chess.fen(), newId);
      pieces = next.pieces;
      return next;
    },
  };
};

it("keeps a piece's identity when it moves", () => {
  const board = setUp();
  const knight = board.at("g1")?.id;
  board.play("Nf3");
  expect(board.at("f3")?.id).toBe(knight);
});

it("moves the king and the rook when castling", () => {
  const board = setUp("4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1");
  const [king, rook] = [board.at("e1")?.id, board.at("h1")?.id];
  board.play("O-O");
  expect(board.at("g1")?.id).toBe(king);
  expect(board.at("f1")?.id).toBe(rook);
});

it("reports the piece that was taken, en passant too", () => {
  const board = setUp("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2");
  const { taken } = board.play("exd6");
  expect(taken.map((p) => p.square)).toEqual(["d5"]);
});

it("replaces the pawn when it promotes", () => {
  const board = setUp("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
  const { pieces, taken } = board.play("a8=Q");
  expect(taken.map((p) => p.type)).toEqual(["pawn"]);
  expect(pieces).toHaveLength(3);
});

it("turns squares into places and back, from both sides", () => {
  for (const square of SQUARES) {
    for (const side of ["white", "black"] as const) {
      expect(fromXY(...toXY(square, side), side)).toBe(square);
    }
  }
});
