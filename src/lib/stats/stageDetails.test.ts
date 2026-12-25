import { describe, expect, it } from "vitest";
import type { GameAnalysis, GameRecord } from "@/core";
import { Chess } from "chess.js";
import { readFault } from "./fault";
import {
  type GameMeasures,
  type MeasuredMove,
  measureGame,
} from "./measureGame";
import { buildBlunderTree, getEndgameKind } from "./blunderTree";
import { getStageDetails, getTaskId, pickSet } from "./stageDetails";

const ROOKS = "4k3/8/8/8/8/8/4R3/4K2r w - - 0 40";

let boards = 0;

/** Each on a board of its own, unless the test says which. */
const createMove = (change: Partial<MeasuredMove> = {}): MeasuredMove => ({
  ply: 31,
  moveNumber: 16,
  stage: "middlegame",
  fen: `4k3/8/8/8/8/8/8/Q3K2R w - ${++boards}`,
  move: "e4",
  bestMove: "d2d4",
  winChanceBefore: 50,
  winChanceAfter: 50,
  piece: "pawn",
  quality: "good",
  isAfterBlunder: false,
  ...change,
});

const blunder = (
  winChanceBefore: number,
  change: Partial<MeasuredMove> = {}
): MeasuredMove =>
  createMove({
    quality: "blunder",
    winChanceBefore,
    winChanceAfter: winChanceBefore - 30,
    fault: { cause: "weakened-position" },
    ...change,
  });

const taken = (
  piece: "queen" | "knight" | "rook",
  was: "moved" | "attacked"
): Pick<MeasuredMove, "fault"> => ({
  fault: {
    cause: "left-something-to-take",
    reply: {
      from: "a8",
      to: "a1",
      piece,
      isCheck: false,
      takes: { piece: "bishop", was },
    },
  },
});

interface Case {
  moves?: MeasuredMove[];
  played?: string[];
  side?: "white" | "black";
  afterMove10?: GameMeasures["afterMove10"];
  won?: boolean;
}

/** Fills up to ten games, because patterns need them. */
const read = (stage: "opening" | "middlegame" | "endgame", cases: Case[]) => {
  const all = [
    ...cases,
    ...Array<Case>(Math.max(0, 10 - cases.length)).fill({}),
  ];
  const games = all.map(
    ({ played = ["b3", "e5"], side = "white", won = true }, index) =>
      ({
        id: `chesscom:${index}`,
        source: "chesscom",
        userSide: side,
        winner: won === (side === "white") ? "white" : "black",
        timeClass: "rapid",
        endedAt: `2026-12-${String(index + 1).padStart(2, "0")}T12:00:00Z`,
        moves: played,
      }) as GameRecord
  );
  const measures = all.map(
    ({ moves = [], afterMove10 = "level" }, index) =>
      ({
        gameId: games[index].id,
        preset: "quick",
        version: 1,
        afterMove10,
        moves,
      }) as unknown as GameMeasures
  );
  return getStageDetails(
    stage,
    games,
    new Map(measures.map((item) => [item.gameId, item]))
  )!;
};

describe("readFault", () => {
  const line = (...moves: string[]) => ({
    moves,
    depth: 12,
    cp: 0,
    whiteWinChance: 50,
  });
  const play = (fen: string, move: string) => {
    const board = new Chess(fen);
    const { to } = board.move(move);
    return { fen: board.fen(), to };
  };

  it("tells a piece that moved into danger from one left there", () => {
    // The black rook on a8 looks down the a-file.
    const fen = "r3k3/8/8/8/8/N7/8/2B1K3 w - - 0 1";
    const left = play(fen, "Kd1");
    expect(
      readFault(fen, left.fen, left.to, line("a3b5"), line("a8a3"))
    ).toMatchObject({
      cause: "left-something-to-take",
      reply: {
        piece: "rook",
        isCheck: false,
        takes: { piece: "knight", was: "attacked" },
      },
    });

    const safe = "r3k3/8/8/8/8/8/2N5/4K3 w - - 0 1";
    const moved = play(safe, "Na3");
    expect(
      readFault(safe, moved.fen, moved.to, line("c2d4"), line("a8a3"))
    ).toMatchObject({ reply: { takes: { was: "moved" } } });
  });

  it("has no reply when the game is over", () => {
    const fen = "7k/8/5KQ1/8/8/8/8/8 w - - 0 1";
    const { fen: after, to } = play(fen, "Qf7");
    expect(
      readFault(fen, after, to, line("g6g7"), line()).reply
    ).toBeUndefined();
  });
});

describe("measureGame", () => {
  it("reads the fault of moves that lost something, and only those", () => {
    const moves = ["e4", "e5", "Qh5", "Nc6", "Qxe5+"];
    const lines = ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "c6e5"];
    const measures = measureGame(
      { id: "chesscom:1", userSide: "white", moves } as unknown as GameRecord,
      {
        preset: "quick",
        version: 1,
        accuracy: { white: 50, black: 90 },
        positions: lines.map((move) => ({
          lines: [{ moves: [move], depth: 12, cp: 0, whiteWinChance: 50 }],
        })),
        moves: moves.map((_, index) => ({
          ply: index + 1,
          side: index % 2 ? "black" : "white",
          quality: index === 4 ? "blunder" : "good",
          winChanceBefore: 50,
          winChanceAfter: index === 4 ? 5 : 50,
        })),
      } as unknown as GameAnalysis
    );
    expect(measures?.moves.map(({ fault }) => fault?.reply?.piece)).toEqual([
      undefined,
      undefined,
      "knight",
    ]);
    expect(measures?.blunders[0].cause).toBe("left-something-to-take");
    expect(measures?.moves.map(({ piece }) => piece)).toEqual([
      "pawn",
      "queen",
      "queen",
    ]);
  });
});

describe("getStageDetails", () => {
  it("waits until enough games are checked", () => {
    expect(getStageDetails("middlegame", [], new Map())).toBeUndefined();
  });

  it("splits middlegame blunders by reason, with how the player stood", () => {
    const left = (standing: number, was: "moved" | "attacked") =>
      blunder(standing, taken("queen", was));
    const details = read("middlegame", [
      { moves: [left(80, "attacked"), left(90, "attacked")] },
      { moves: [left(50, "attacked"), left(30, "moved")] },
      { moves: [blunder(80), createMove({ winChanceBefore: 80 })] },
      { moves: [blunder(80, { stage: "endgame" })] },
    ]);
    expect(details).toMatchObject({
      played: 6,
      blunders: {
        count: 5,
        children: [
          {
            id: "left-something-to-take",
            count: 4,
            standings: { better: 2, level: 1, worse: 1 },
            children: [
              { id: "attacked", count: 3 },
              { id: "moved", count: 1, children: [] },
            ],
          },
          // Too few to split again.
          { id: "weakened-position", count: 1, children: [] },
        ],
      },
    });
    const count = (group?: string) => pickSet(details, { group }).length;
    expect(count()).toBe(5);
    expect(count("left-something-to-take")).toBe(4);
    expect(count("left-something-to-take/attacked")).toBe(3);
    // An old address leads to all of them.
    expect(count("better")).toBe(5);
  });

  it("skips a level that holds only one thing", () => {
    const lost = (piece: "rook" | "pawn") =>
      blunder(70, {
        fault: {
          cause: "left-something-to-take",
          reply: {
            from: "a8",
            to: "a1",
            piece: "queen",
            isCheck: false,
            takes: { piece, was: "attacked" },
          },
        },
      });
    const details = read("middlegame", [
      { moves: [lost("rook"), lost("pawn"), lost("pawn"), lost("pawn")] },
    ]);
    expect(details).toMatchObject({
      blunders: {
        children: [{ children: [{ id: "pawn" }, { id: "rook" }] }],
      },
    });
  });

  it("splits by the piece that could have won material", () => {
    const missed = (bestMove: string) =>
      blunder(70, {
        fen: "4k3/8/8/8/8/8/8/Q3K2R w - - 0 1",
        bestMove,
        fault: { cause: "missed-winning-material" },
      });
    const details = read("middlegame", [
      { moves: ["a1a5", "a1b1", "h1h5", "e1e2"].map(missed) },
    ]);
    expect(details).toMatchObject({
      blunders: {
        children: [
          {
            children: [
              { group: { kind: "winner", piece: "queen" }, count: 2 },
              { group: { piece: "rook" } },
              { group: { piece: "king" } },
            ],
          },
        ],
      },
    });
  });

  it("lets nobody practise a hundred moves", () => {
    const boards = Array.from({ length: 30 }, (_, index) =>
      blunder(70, { fen: `board${index} w - -` })
    );
    const details = read(
      "middlegame",
      boards.map((move) => ({ moves: [move] }))
    );
    expect(details).toHaveProperty("blunders.count", 30);
    expect(pickSet(details, { group: "weakened-position" })).toHaveLength(20);
    expect(details.tasks[0].moves).toHaveLength(30);
    expect(details.tasks[0].picked).toHaveLength(10);
  });

  it("offers sets with at least two moves to practise", () => {
    const { tasks } = read("middlegame", [
      {
        moves: [
          blunder(70, taken("queen", "attacked")),
          blunder(70, taken("queen", "attacked")),
          blunder(70, taken("knight", "moved")),
          blunder(70, taken("rook", "attacked")),
        ],
      },
    ]);
    expect(tasks).toMatchObject([
      { kind: "already-attacked", of: 4, moves: { length: 3 } },
      { kind: "takers", pieces: ["queen", "knight"], moves: { length: 3 } },
    ]);
  });

  it("leaves out moves without a better one", () => {
    const details = read("middlegame", [
      { moves: [blunder(70, { bestMove: undefined }), blunder(70)] },
    ]);
    expect(details).toHaveProperty("blunders.count", 2);
    expect(pickSet(details, { group: "weakened-position" })).toHaveLength(1);
    expect(details.tasks).toEqual([]);
  });

  it("counts opening games, and the starts that went wrong", () => {
    const slip = createMove({
      stage: "opening",
      moveNumber: 7,
      quality: "mistake",
      winChanceAfter: 38,
      fault: { cause: "weakened-position" },
    });
    const bad = (): Case => ({
      side: "black",
      afterMove10: "worse",
      moves: [{ ...slip, fen: `4k3/8/8/8/8/8/8/R3K3 w - ${++boards}` }],
    });
    const details = read("opening", [
      { ...bad(), played: ["d4", "d5"] },
      // The same setup in another order.
      { ...bad(), played: ["Nf3", "d5", "d4"] },
      { side: "black", played: ["e4", "d5"] },
      { afterMove10: "over-early" },
    ]);
    if (details.stage !== "opening") throw new Error("Another stage");
    expect(details.sides).toMatchObject({
      white: { games: 6, standings: { level: 6 } },
      black: { games: 3, standings: { better: 0, level: 1, worse: 2 } },
    });
    expect(details.tasks).toMatchObject([
      { kind: "first-moves", own: "d5", theirs: "d4", of: 2 },
    ]);
    expect(pickSet(details, { task: "first-moves" })).toHaveLength(2);
    expect(pickSet(details, { filter: "black", group: "1…d5" })).toHaveLength(
      2
    );
    expect(pickSet(details, { filter: "white" })).toEqual([]);
  });

  it("splits endgame blunders by reason, then by the pieces left", () => {
    expect(getEndgameKind(ROOKS)).toBe("rooks");
    expect(getEndgameKind("4k3/8/8/8/8/8/8/N3K2q b - - 0 1")).toBe("queens");
    // The turn and castling rights hold letters too.
    expect(getEndgameKind("4k3/8/8/8/8/8/8/N3K3 b Qq - 0 1")).toBe(
      "minor-pieces"
    );

    const check = blunder(80, {
      stage: "endgame",
      fen: ROOKS,
      fault: {
        cause: "walked-into-tactic",
        reply: { from: "h1", to: "h8", piece: "rook", isCheck: true },
      },
    });
    const details = read("endgame", [
      { moves: [check], won: false },
      { moves: [check], won: false },
      { moves: [check] },
      { moves: [{ ...check, fen: "4k3/8/8/8/8/8/8/N3K2q w - - 0 1" }] },
    ]);
    expect(details).toMatchObject({
      blunders: {
        children: [
          {
            id: "walked-into-tactic",
            children: [
              { id: "rooks", count: 3 },
              { id: "queens", count: 1 },
            ],
          },
        ],
      },
    });
    expect(details.tasks).toMatchObject([
      { kind: "allowed-check", byRooks: true, of: 3, moves: { length: 3 } },
      { kind: "lost-from-ahead", of: 2, moves: { length: 2 } },
      { kind: "cause", cause: "walked-into-tactic", of: 4 },
    ]);
    expect(details.tasks.map(getTaskId)).toEqual([
      "allowed-check",
      "lost-from-ahead",
      "walked-into-tactic",
    ]);
  });
});

describe("how long the player thought", () => {
  const timed = (...seconds: (number | undefined)[]) =>
    buildBlunderTree(
      seconds.map((time) => ({
        ...blunder(70, { seconds: time }),
        game: {} as GameRecord,
      })),
      "middlegame"
    ).children[0].children.map(({ id, count }) => [id, count]);

  it("is the last level, with the quickest first", () => {
    expect(timed(60, 4.9, 5, 29, 10, 30)).toEqual([
      ["under-5", 1],
      ["5-to-10", 1],
      ["10-to-30", 2],
      ["30-or-more", 2],
    ]);
  });

  it("is shown for two, also when both took as long", () => {
    expect(timed(7, 8)).toEqual([["5-to-10", 2]]);
    expect(timed(7)).toEqual([]);
  });

  it("is left out when a game has no clock", () => {
    expect(timed(7, undefined)).toEqual([]);
  });
});
