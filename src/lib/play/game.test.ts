import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { Opening, Side } from "@/core";
import { createGame, getOutcome, replayGame, toGameRecord } from "./game";
import { NORMAL_START } from "./startPosition";
import type { ComputerGame, Outcome } from "./types";

const play = (
  moves: string[],
  {
    userSide = "white",
    startFen = NORMAL_START,
    resigned = false,
  }: { userSide?: Side; startFen?: string; resigned?: boolean } = {}
) => {
  const chess = new Chess(startFen);
  const game: ComputerGame = {
    ...createGame(
      { level: "casual", side: userSide, startFen },
      { now: new Date("2026-12-22T20:15:30Z") }
    ),
    moves: moves.map((san) => chess.move(san).lan),
    resigned,
    finishedAt: "2026-12-22T20:40:00.000Z",
  };
  return { game, chess, outcome: getOutcome(chess, game) };
};

const toRecord = (
  { game, chess, outcome }: ReturnType<typeof play>,
  options?: Parameters<typeof toGameRecord>[3]
) =>
  toGameRecord(
    game,
    outcome as Outcome,
    { moves: replayGame(game).moves, finalFen: chess.fen() },
    options
  );

const FOOLS_MATE = ["f3", "e5", "g4", "Qh4#"];
const KNIGHTS_OUT_AND_BACK = ["Nf3", "Nf6", "Ng1", "Ng8"];

describe("how a game ends", () => {
  it.each<[string, ReturnType<typeof play>, Outcome | undefined]>([
    ["goes on", play(["e4", "e5"]), undefined],
    [
      "is lost by checkmate",
      play(FOOLS_MATE),
      { result: "loss", ending: "checkmate" },
    ],
    [
      "is won by checkmate",
      play(FOOLS_MATE, { userSide: "black" }),
      { result: "win", ending: "checkmate" },
    ],
    [
      "is lost by resigning",
      play(["e4"], { resigned: true }),
      { result: "loss", ending: "resignation" },
    ],
    [
      "is drawn by stalemate",
      play(["Qc7"], { startFen: "k7/8/8/8/8/8/2Q5/K7 w - - 0 1" }),
      { result: "draw", ending: "stalemate" },
    ],
    [
      "is drawn when neither side can win",
      play(["Kxb2"], { startFen: "k7/8/8/8/8/8/1n6/K7 w - - 0 1" }),
      { result: "draw", ending: "insufficient-material" },
    ],
    [
      "goes on when a position has only come up twice",
      play(KNIGHTS_OUT_AND_BACK),
      undefined,
    ],
    [
      "is drawn when a position comes up a third time",
      play([...KNIGHTS_OUT_AND_BACK, ...KNIGHTS_OUT_AND_BACK]),
      { result: "draw", ending: "repetition" },
    ],
    [
      "is drawn after fifty moves without a capture or a pawn move",
      play(["Rb2"], { startFen: "k7/8/8/8/8/8/8/KR6 w - - 99 80" }),
      { result: "draw", ending: "fifty-moves" },
    ],
    [
      "counts checkmate on the fiftieth move as a win",
      play(["Rb8#"], {
        startFen: "7k/R7/8/8/8/8/8/KR6 w - - 99 80",
      }),
      { result: "win", ending: "checkmate" },
    ],
  ])("%s", (_, { outcome }, expected) => {
    expect(outcome).toEqual(expected);
  });
});

describe("running out of time", () => {
  const timeOut = (startFen: string) =>
    getOutcome(new Chess(startFen), {
      userSide: "white",
      resigned: false,
      timedOut: true,
    });

  it("loses, unless the computer has only its king left", () => {
    expect(timeOut(NORMAL_START)).toEqual({ result: "loss", ending: "time" });
    expect(timeOut("7k/8/8/8/8/8/P7/K7 w - - 0 1")).toEqual({
      result: "draw",
      ending: "insufficient-material",
    });
  });

  it("is written in the game's PGN", () => {
    const played = play(["e4", "e5"]);
    const game: ComputerGame = {
      ...played.game,
      settings: { ...played.game.settings, timeControl: "600" },
      timedOut: true,
    };
    const { pgn } = toRecord({
      ...played,
      game,
      outcome: getOutcome(played.chess, game),
    });
    expect(pgn).toContain('[TimeControl "600"]');
    expect(pgn).toContain('[Termination "Computer won on time"]');
  });
});

describe("a finished game", () => {
  it("can be read back with the same moves and result", () => {
    const record = toRecord(play(FOOLS_MATE, { userSide: "black" }), {
      player: { name: 'Ann "The \\Rook"', rating: 1036 },
    });

    const read = new Chess();
    read.loadPgn(record.pgn);

    expect(read.history()).toEqual(FOOLS_MATE);
    expect(read.getHeaders()).toMatchObject({
      White: "Computer",
      WhiteElo: "800",
      Black: "Ann The Rook",
      BlackElo: "1036",
      Result: "0-1",
      Date: "2026.12.22",
      UTCTime: "20:15:30",
      TimeControl: "-",
      Termination: expect.stringMatching(/won by checkmate$/),
    });
    expect(record).toMatchObject({
      source: "computer",
      userSide: "black",
      winner: "black",
      ending: "checkmate",
      endedAt: "2026-12-22T20:40:00.000Z",
      timeClass: "untimed",
      rated: false,
      moves: FOOLS_MATE,
      finalFen: read.fen(),
      computer: { levelId: "casual", approximateRating: 800 },
    });
    expect(record.id).toMatch(/^computer:[0-9a-f-]{36}$/);
  });

  it("keeps a starting position where Black moves first", () => {
    const startFen =
      "r3kb1r/pp2nppp/3p2b1/q1p1p3/P1B1P1P1/1PNP1Q1P/1BP2P2/R3K2R b KQkq - 0 12";
    const record = toRecord(play(["f6", "h4"], { startFen, resigned: true }), {
      findOpening: () => ({ name: "Wrong", family: "Wrong" }),
    });

    const read = new Chess();
    read.loadPgn(record.pgn);

    expect(record.pgn).toContain("12... f6 13. h4 0-1");
    expect(record.startFen).toBe(startFen);
    expect(record.opening).toBeUndefined();
    expect(read.fen()).toBe(record.finalFen);
  });

  it("names the opening and the result of a draw", () => {
    const opening: Opening = { name: "Réti Opening", family: "Réti Opening" };
    const record = toRecord(
      play([...KNIGHTS_OUT_AND_BACK, ...KNIGHTS_OUT_AND_BACK]),
      { findOpening: (moves) => (moves[0] === "Nf3" ? opening : undefined) }
    );

    expect(record.opening).toEqual(opening);
    expect(record.winner).toBe("draw");
    expect(record.white).toEqual({ name: "You" });
    expect(record.pgn).toMatch(/1\/2-1\/2$/);
  });
});

describe("a new game", () => {
  it("gives a random side fairly", () => {
    const sideFor = (value: number) =>
      createGame(
        { level: "casual", side: "random", startFen: NORMAL_START },
        { random: () => value }
      ).userSide;

    expect(sideFor(0.49)).toBe("white");
    expect(sideFor(0.5)).toBe("black");
  });
});
