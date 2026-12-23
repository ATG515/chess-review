import { describe, expect, it } from "vitest";
import type { GameAnalysis, GameRecord } from "@/core";
import { Chess } from "chess.js";
import { readFault } from "./fault";
import {
  type GameMeasures,
  type MeasuredMove,
  measureGame,
} from "./measureGame";
import {
  getEndgameKind,
  getStageDetails,
  getTaskId,
  pickSet,
} from "./stageDetails";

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

  it("groups middlegame blunders by how the player stood", () => {
    const details = read("middlegame", [
      { moves: [blunder(80), blunder(90, { winChanceAfter: 5 })] },
      { moves: [blunder(50), createMove({ winChanceBefore: 80 })] },
      { moves: [blunder(80, { stage: "endgame" })] },
    ]);
    expect(details.items.map(({ group }) => group)).toEqual([
      "better",
      "better",
      "level",
    ]);
    expect(details.items[0].move?.winChanceAfter).toBe(5);
    expect(details.groups).toEqual([
      { id: "better", moves: 3 },
      { id: "level", moves: 1 },
      { id: "worse", moves: 0 },
    ]);
    expect(pickSet(details, { group: "better" })).toHaveLength(2);
    expect(pickSet(details, { group: "worse" })).toEqual([]);
    expect(pickSet(details, { filter: "weakened-position" })).toHaveLength(3);
  });

  it("lets nobody practise a hundred moves", () => {
    const boards = Array.from({ length: 30 }, (_, index) =>
      blunder(70, { fen: `board${index} w - -` })
    );
    const details = read(
      "middlegame",
      boards.map((move) => ({ moves: [move] }))
    );
    expect(details.items).toHaveLength(30);
    expect(pickSet(details, { group: "better" })).toHaveLength(20);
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
    expect(details.items).toHaveLength(2);
    expect(pickSet(details, { group: "better" })).toHaveLength(1);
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
    const bad: Case = {
      side: "black",
      afterMove10: "worse",
      moves: [slip],
    };
    const details = read("opening", [
      { ...bad, played: ["d4", "d5"] },
      // The same setup in another order.
      {
        ...bad,
        played: ["Nf3", "d5", "d4"],
        moves: [{ ...slip, fen: "4k3/8/8/8/8/8/8/R3K2R w - - 0 7" }],
      },
      { side: "black", played: ["e4", "d5"] },
      { afterMove10: "over-early" },
    ]);
    expect(details.items).toHaveLength(9);
    expect(details.groups).toEqual([{ id: "black d5" }, { id: "white b3" }]);
    expect(details.items.filter(({ isBad }) => isBad)).toHaveLength(2);
    expect(details.tasks).toMatchObject([
      { kind: "first-moves", own: "d5", theirs: "d4", of: 2 },
    ]);
    expect(pickSet(details, { task: "first-moves" })).toHaveLength(2);
  });

  it("puts rare openings together", () => {
    const { groups, items } = read(
      "opening",
      ["a3", "b3", "c4", "d4", "e4"].map((move) => ({ played: [move, "e5"] }))
    );
    expect(groups).toHaveLength(4);
    expect(groups[3]).toEqual({ id: "other" });
    expect(items.filter(({ group }) => group === "other")).toHaveLength(2);
  });

  it("groups endgame blunders by the pieces left", () => {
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
    ]);
    expect(details.groups).toEqual([{ id: "rooks", moves: 3 }]);
    expect(details.tasks).toMatchObject([
      { kind: "allowed-check", byRooks: true, of: 3, moves: { length: 3 } },
      { kind: "lost-from-ahead", of: 2, moves: { length: 2 } },
      { kind: "cause", cause: "walked-into-tactic", of: 3 },
    ]);
    expect(details.tasks.map(getTaskId)).toEqual([
      "allowed-check",
      "lost-from-ahead",
      "walked-into-tactic",
    ]);
  });
});
