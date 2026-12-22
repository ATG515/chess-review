import { describe, expect, it } from "vitest";
import { NORMAL_START, readStartPosition } from "./startPosition";

const MIDDLE_GAME =
  "r3kb1r/pp2nppp/3p2b1/q1p1p3/P1B1P1P1/1PNP1Q1P/1BP2P2/R3K2R w KQkq - 1 12";

describe("reading a pasted position", () => {
  it.each([
    ["a full position", ` ${MIDDLE_GAME}\n`, MIDDLE_GAME],
    [
      "only the board, with White to move and no castling",
      MIDDLE_GAME.split(" ")[0],
      MIDDLE_GAME.replace("KQkq - 1 12", "- - 0 1"),
    ],
    [
      "the board and side",
      "k7/8/8/8/8/8/P7/K7 b",
      "k7/8/8/8/8/8/P7/K7 b - - 0 1",
    ],
    [
      "castling that isn't possible any more",
      "4k2r/8/8/8/8/8/8/R4K2 w KQkq - 0 1",
      "4k2r/8/8/8/8/8/8/R4K2 w k - 0 1",
    ],
    [
      "empty squares written one by one",
      "k7/8/8/8/8/8/P1111111/K7 w - - 0 1",
      "k7/8/8/8/8/8/P7/K7 w - - 0 1",
    ],
  ])("accepts %s", (_, text, fen) => {
    expect(readStartPosition(text)).toMatchObject({ ok: true, fen });
  });

  it("says who moves first", () => {
    expect(readStartPosition("k7/8/8/8/8/8/P7/K7 b")).toMatchObject({
      sideToMove: "black",
    });
  });

  it.each([
    [
      "the last position of a game",
      '[White "A"]\n\n1. e4 e5 2. Nf3 *',
      "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    ],
    [
      "moves without any headers",
      "1. e4",
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    ],
  ])("accepts %s", (_, text, fen) => {
    expect(readStartPosition(text)).toMatchObject({ ok: true, fen });
  });

  it.each([
    ["", "empty"],
    // The example in the design.
    ["r3kb1r/pp2nppp/3p2b1/q1p1", "missingPart"],
    ["r3kb1r/pp2nppp/3p2b1/q1p1p1", "missingPart"],
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN w KQkq - 0 1", "missingPart"],
    ["rnbqkbnr/ppppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "unreadable"],
    [
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR/8 w KQkq - 0 1",
      "unreadable",
    ],
    ["hello", "unreadable"],
    ["1. e4 e5 2. Ke3", "unreadable"],
    [NORMAL_START.replace(" w ", " x "), "unreadable"],
    ["8/8/8/8/8/8/8/K7 w - - 0 1", "kings"],
    ["kk6/8/8/8/8/8/8/K7 w - - 0 1", "kings"],
    ["k6P/8/8/8/8/8/8/K7 w - - 0 1", "pawns"],
    ["k7/8/8/8/QQQQQQQQ/QQQQQQQQ/8/K7 w - - 0 1", "tooManyPieces"],
    ["k7/8/8/8/8/8/8/K6R w - - 0 1", undefined],
    ["k6R/8/8/8/8/8/8/K7 w - - 0 1", "wrongSideInCheck"],
    ["k7/1Q6/1K6/8/8/8/8/8 b - - 0 1", "gameOver"],
    ["k7/2Q5/1K6/8/8/8/8/8 b - - 0 1", "gameOver"],
    ["k7/8/8/8/8/8/8/K7 w - - 0 1", "gameOver"],
    ["1. f3 e5 2. g4 Qh4#", "gameOver"],
  ])("explains what is wrong with %j", (text, problem) => {
    const result = readStartPosition(text);

    expect(result.ok ? undefined : result.problem).toBe(problem);
    if (!result.ok) expect(result.message).toMatch(/^[A-Z].*\.$/);
  });
});
