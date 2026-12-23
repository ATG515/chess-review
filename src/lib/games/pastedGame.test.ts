import { describe, expect, it } from "vitest";
import { readPastedGame, readPastedNames } from "./pastedGame";

const NOW = new Date("2026-12-23T06:00:00.000Z");
const read = (text: string) => readPastedGame(text, { now: NOW });
const readGame = (text: string) => {
  const result = read(text);
  if (!result.ok) throw new Error(result.message);
  return result;
};
const messageOf = (text: string) => {
  const result = read(text);
  return result.ok ? undefined : result.message;
};

const CHESS_COM = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2026.12.20"]
[White "Ann"]
[Black "Bo"]
[Result "0-1"]
[WhiteElo "745"]
[BlackElo "788"]
[TimeControl "180+2"]
[Termination "Bo won by resignation"]
[Link "https://www.chess.com/game/live/188513616022"]

1. e4 {[%clk 0:02:59.1]} 1... e5 {[%clk 0:03:01]} 2. Nf3 {[%clk 0:02:55]} 2... Nc6 {[%clk 0:02:58]} 0-1`;

describe("a pasted game", () => {
  it("reads a PGN from Chess.com", () => {
    const { game, siteId } = readGame(CHESS_COM);
    expect(siteId).toBe("chesscom:188513616022");
    expect(game).toMatchObject({
      source: "pgn",
      userSide: null,
      white: { name: "Ann", rating: 745 },
      black: { name: "Bo", rating: 788 },
      winner: "black",
      ending: "resignation",
      timeClass: "blitz",
      endedAt: "2026-12-20T12:00:00.000Z",
      moves: ["e4", "e5", "Nf3", "Nc6"],
      clocks: [179.1, 181, 175, 178],
    });
  });

  it("knows a daily game from Chess.com by the id it is saved under", () => {
    const daily = CHESS_COM.replace("/live/", "/daily/")
      .replace("188513616022", "42")
      .replace("180+2", "1/86400");
    const { game, siteId } = readGame(daily);
    expect(siteId).toBe("chesscom:daily-42");
    expect(game.timeClass).toBe("daily");
  });

  it("doesn't take a tournament's time control for a daily game", () => {
    const long = CHESS_COM.replace("180+2", "40/7200:3600");
    expect(readGame(long).game.timeClass).toBe("classical");
  });

  it("reads bare moves, however they are written", () => {
    const { game, siteId } = readGame("1.e4 e5 2.Nf3! Nc6 3 . Bc4 Bc5 4. 0-0");
    expect(game.moves).toEqual("e4 e5 Nf3 Nc6 Bc4 Bc5 O-O".split(" "));
    expect(siteId).toBeUndefined();
    expect(game).toMatchObject({
      white: { name: "White" },
      winner: null,
      timeClass: "untimed",
      endedAt: NOW.toISOString(),
    });
    expect(readGame("e4 e5 Nf3").game.moves).toHaveLength(3);
  });

  it("leaves out comments, side lines and marks", () => {
    const { game } = readGame(
      "1. e4 $1 (1. d4 d5 (1... Nf6 {a (b}) 2. c4) 1... e5 {fine :)} 2. Nf3 *"
    );
    expect(game.moves).toEqual(["e4", "e5", "Nf3"]);
  });

  it("knows checkmate without being told", () => {
    expect(readGame("1. f3 e5 2. g4 Qh4").game).toMatchObject({
      winner: "black",
      ending: "checkmate",
      moves: ["f3", "e5", "g4", "Qh4#"],
    });
  });

  it("starts from another position when the game does", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 1";
    const { game } = readGame(`[SetUp "1"]\n[FEN "${fen}"]\n\n1... Kd7 2. e4`);
    expect(game.startFen).toBe(fen);
    expect(game.moves).toEqual(["Kd7", "e4"]);
  });

  it("takes the first of several games", () => {
    const { game } = readGame(`${CHESS_COM}\n\n${CHESS_COM}`);
    expect(game.moves).toHaveLength(4);
  });

  it("gives the same game the same id", () => {
    expect(readGame(CHESS_COM).game.id).toBe(readGame(CHESS_COM).game.id);
    expect(readGame("1. e4").game.id).not.toBe(readGame("1. d4").game.id);
  });

  it("recognises a Lichess game", () => {
    const text = '[Site "https://lichess.org/S31fbFY9"]\n\n1. e4';
    expect(readGame(text).siteId).toBe("lichess:S31fbFY9");
  });

  it("says what is wrong", () => {
    expect(messageOf(" ")).toBe("Paste the moves of a game.");
    expect(messageOf("hello there")).toMatch(/can’t find any moves/);
    expect(messageOf("1. e4 e5 2. Nf6")).toMatch(/“Nf6” at move 2\./);
    expect(
      messageOf("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    ).toMatch(/This is a position/);
  });

  it("finds the names while the text is still being pasted", () => {
    expect(readPastedNames(CHESS_COM)).toEqual({ white: "Ann", black: "Bo" });
    expect(readPastedNames('[White "?"]')).toEqual({
      white: "White",
      black: "Black",
    });
  });
});
