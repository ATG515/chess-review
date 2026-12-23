import { describe, expect, it } from "vitest";
import type { GameOutcome, GameRecord } from "@/core";
import { getClock, getTimeControl } from "./clock";
import { getConditions, isClearDifference } from "./conditions";
import { getFindings } from "./findings";
import { getForm } from "./form";
import type { CheckedGame } from "./home";
import type { GameMeasures, MeasuredMove } from "./measureGame";
import { getRatingStep } from "./ratings";

const createMove = (change: Partial<MeasuredMove> = {}): MeasuredMove => ({
  ply: 1,
  moveNumber: 1,
  stage: "middlegame",
  fen: "",
  move: "e4",
  bestMove: "d2d4",
  winChanceBefore: 50,
  winChanceAfter: 50,
  piece: "pawn",
  quality: "good",
  isAfterBlunder: false,
  seconds: 20,
  secondsLeft: 400,
  ...change,
});

const blunder = (change: Partial<MeasuredMove> = {}) =>
  createMove({ quality: "blunder", winChanceAfter: 20, ...change });

/** Far enough apart that one blunder doesn't follow another. */
const spread = (moves: MeasuredMove[]) =>
  moves.flatMap((move) => [move, ...Array(3).fill(createMove())]);

const createItem = (
  index: number,
  {
    moves = [],
    outcome = "win",
    accuracy = 80,
    game = {},
  }: {
    moves?: MeasuredMove[];
    outcome?: GameOutcome;
    accuracy?: number;
    game?: Partial<GameRecord>;
  } = {}
): CheckedGame => ({
  outcome,
  game: {
    id: `chesscom:${index}`,
    userSide: "white",
    timeControl: "600",
    // Noon, a day apart.
    endedAt: new Date(2026, 11, 1 + index, 12).toISOString(),
    ...game,
  } as GameRecord,
  measures: {
    accuracy,
    moves,
    blunders: moves.filter(({ quality }) => quality === "blunder"),
  } as unknown as GameMeasures,
});

const repeat = <T>(count: number, create: (index: number) => T) =>
  Array.from({ length: count }, (_, index) => create(index));

describe("getClock", () => {
  it("reads the time spent on a move, with the increment", () => {
    const clock = getClock({
      timeControl: "180+2",
      moves: ["e4", "e5", "Nf3"],
      clocks: [178, 181, 170],
    });
    expect(clock?.readMove(1)).toEqual({ seconds: 4, secondsLeft: 178 });
    expect(clock?.readMove(3)).toEqual({ seconds: 10, secondsLeft: 170 });
  });

  it("knows when there is no clock to read", () => {
    expect(getTimeControl("1/86400")).toBeUndefined();
    expect(getTimeControl("-")).toBeUndefined();
    expect(
      getClock({ timeControl: "600", moves: ["e4"], clocks: undefined })
    ).toBeUndefined();
  });
});

describe("getFindings", () => {
  const kindsOf = (checked: CheckedGame[]) =>
    getFindings(checked).map(({ kind }) => kind);

  it("counts the opponent's blunders that weren't used", () => {
    const answer = (quality: MeasuredMove["quality"], winChanceAfter = 50) =>
      createMove({ isAfterBlunder: true, quality, winChanceAfter });
    const [finding] = getFindings([
      createItem(1, { moves: repeat(6, () => answer("best")) }),
      createItem(2, { moves: [answer("mistake", 40), answer("blunder", 10)] }),
      createItem(3, { moves: [answer("mistake", 30), answer("good")] }),
    ]);
    expect(finding).toMatchObject({
      kind: "missed-chances",
      count: 3,
      of: 10,
      example: { winChanceAfter: 10, game: { id: "chesscom:2" } },
    });
  });

  it("says nothing about a few blunders", () => {
    const moves = repeat(9, () => blunder({ seconds: 1 }));
    expect(kindsOf([createItem(1, { moves })])).toEqual([]);
  });

  it("finds rushed blunders, with a limit that fits the time control", () => {
    const moves = spread(repeat(10, () => blunder({ seconds: 2 })));
    expect(getFindings([createItem(1, { moves })])).toMatchObject([
      { kind: "rushed", seconds: 10, count: 10, of: 10 },
    ]);
    const game = { timeControl: "60" };
    expect(kindsOf([createItem(1, { moves, game })])).toEqual([]);
  });

  it("finds the piece that goes wrong more than the others", () => {
    const moves = [
      ...spread(repeat(10, () => blunder({ piece: "rook" }))),
      ...repeat(60, () => createMove({ piece: "rook" })),
      ...spread(repeat(10, () => blunder({ piece: "queen" }))),
      ...repeat(300, () => createMove({ piece: "queen" })),
    ];
    expect(getFindings([createItem(1, { moves })])).toMatchObject([
      { kind: "piece", piece: "rook", count: 10, of: 20 },
    ]);
  });

  it("finds blunders that follow each other, and those short of time", () => {
    const pairs = repeat(6, () => [blunder(), ...spread([blunder()])]);
    expect(kindsOf([createItem(1, { moves: pairs.flat() })])).toEqual([
      "one-after-another",
    ]);
    const late = spread(repeat(10, () => blunder({ secondsLeft: 30 })));
    expect(kindsOf([createItem(1, { moves: late })])).toEqual([
      "short-of-time",
    ]);
  });

  it("takes each example from another game", () => {
    const rushedAhead = blunder({ seconds: 1, winChanceBefore: 90 });
    const found = getFindings([
      createItem(1, { moves: spread(repeat(9, () => rushedAhead)) }),
      createItem(2, {
        moves: spread([{ ...rushedAhead, winChanceAfter: 40 }]),
      }),
    ]);
    expect(found.map(({ kind, example }) => [kind, example?.game.id])).toEqual([
      ["rushed", "chesscom:1"],
      ["while-ahead", "chesscom:2"],
    ]);
  });
});

describe("getConditions", () => {
  it("compares settings, and leaves out those with too few games", () => {
    const checked = repeat(20, (index) =>
      createItem(index, {
        outcome: index % 2 ? "loss" : "win",
        game: { userSide: index % 2 ? "black" : "white" },
      })
    );
    const conditions = getConditions(checked);
    // Always at noon, and always the first game of the day.
    expect(conditions).toEqual([
      {
        id: "colour",
        first: { won: 10, games: 10 },
        second: { won: 0, games: 10 },
      },
    ]);
    expect(isClearDifference(conditions[0])).toBe(true);
  });

  it("follows games played one after the other", () => {
    const checked = repeat(12, (index) =>
      createItem(index, {
        outcome: index < 6 ? "win" : "loss",
        game: { endedAt: new Date(2026, 11, 1, 10, 20 * index).toISOString() },
      })
    );
    const afterResult = getConditions(checked).find(
      ({ id }) => id === "last-result"
    );
    expect(afterResult).toMatchObject({
      first: { won: 5, games: 6 },
      second: { won: 0, games: 5 },
    });
  });

  it("doesn't make much of a small gap", () => {
    const [first, second] = [
      { won: 7, games: 15 },
      { won: 8, games: 16 },
    ];
    expect(isClearDifference({ id: "colour", first, second })).toBe(false);
  });
});

describe("getForm", () => {
  it("compares the last ten games with the ten before", () => {
    const form = getForm(
      repeat(25, (index) =>
        createItem(index, {
          accuracy: index < 15 ? 70 : 80,
          outcome: index % 2 ? "win" : "draw",
          moves: index < 15 ? [blunder()] : [],
        })
      )
    );
    expect(form.games).toHaveLength(20);
    expect(form.trend).toEqual({
      now: { accuracy: 80, blunders: 0 },
      before: { accuracy: 70, blunders: 1 },
    });
    expect(form.inWins).toBe(75);
    expect(form.inLosses).toBeUndefined();
  });

  it("doesn't compare with fewer than 20 games", () => {
    expect(getForm(repeat(19, (index) => createItem(index))).trend).toBe(
      undefined
    );
  });
});

describe("getRatingStep", () => {
  it("takes the usual step, whatever happened between the games", () => {
    const games = [1000, 1010, 1000, 1300, 1310, 1320].map(
      (ratingAfter) =>
        ({
          rated: true,
          userSide: "white",
          white: { name: "Ann", ratingAfter },
        }) as GameRecord
    );
    expect(getRatingStep(games)).toBe(10);
    expect(getRatingStep(games.slice(1))).toBeUndefined();
  });
});
