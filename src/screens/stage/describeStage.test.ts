import { describe, expect, it } from "vitest";
import { getMomentId, type MoveInGame, type StageDetails } from "@/lib/stats";
import { describeSet, describeStage } from "./describeStage";

const createMove = (
  ply: number,
  change: Partial<MoveInGame> = {}
): MoveInGame => ({
  ply,
  moveNumber: Math.ceil(ply / 2),
  stage: "middlegame",
  fen: "r3k3/8/8/8/8/8/2N5/4K3 w - - 0 1",
  move: "Na3",
  bestMove: "c2d4",
  winChanceBefore: 80,
  winChanceAfter: 40,
  piece: "knight",
  quality: "blunder",
  isAfterBlunder: false,
  fault: {
    cause: "left-something-to-take",
    reply: {
      from: "a8",
      to: "a3",
      piece: "rook",
      isCheck: false,
      takes: { piece: "knight", was: "moved" },
    },
  },
  game: {
    id: "chesscom:1",
    userSide: "white",
    white: { name: "Ann" },
    black: { name: "Bo" },
  } as unknown as MoveInGame["game"],
  ...change,
});

const moves = ["r3k3", "r4k2", "r5k1"].map((rank, index) =>
  // Another board each time, or it would be the same mistake again.
  createMove(21 + 2 * index, {
    fen: `${rank}/8/8/8/8/8/2N5/4K3 w - - 0 1`,
    winChanceAfter: 30 + index,
  })
);

const middlegame: StageDetails = {
  stage: "middlegame",
  groups: [
    { id: "better", moves: 20 },
    { id: "level", moves: 7 },
    { id: "worse", moves: 0 },
  ],
  items: [
    {
      group: "better",
      filter: "left-something-to-take",
      isBad: true,
      move: moves[0],
    },
    {
      group: "better",
      filter: "weakened-position",
      isBad: true,
      move: moves[1],
    },
    {
      group: "level",
      filter: "left-something-to-take",
      isBad: true,
      move: moves[2],
    },
  ],
  tasks: [{ kind: "moved-into-attack", of: 3, moves, picked: moves }],
};

describe("describeStage", () => {
  it("opens the biggest bar first", () => {
    const view = describeStage(middlegame, {});
    expect(view.headline).toEqual({
      first: "2 of 3 blunders came",
      second: "when you were ahead.",
    });
    expect(view.chart?.selected).toBe("better");
    expect(
      view.chart?.bars.map(({ value, amount }) => [value, amount])
    ).toEqual([
      ["2", 2],
      ["1", 1],
      ["0", 0],
    ]);
    expect(view.mistake).toMatchObject({
      title: "You were ahead",
      number: 1,
      of: 2,
      text: "Na3 lost your knight to the rook.",
      source: "Move 11 against Bo",
      threat: { from: "a8", to: "a3", takes: true },
      practise: {
        label: "Practise both",
        href: "/practice?stage=middlegame&group=better",
      },
    });
    expect(view.previous).toBeUndefined();
    expect(view.next).toBe(getMomentId(moves[1]));
  });

  it("goes through every bar when one cause is chosen", () => {
    const view = describeStage(middlegame, {
      filter: "left-something-to-take",
      move: getMomentId(moves[2]),
    });
    expect(view.filters.map(({ label }) => label)).toEqual([
      "All 3",
      "Left something 2",
      "Weakened 1",
    ]);
    expect(view.mistake).toMatchObject({
      title: "Left something to be taken",
      number: 2,
      of: 2,
    });
    // The bar that holds the open blunder.
    expect(view.chart?.selected).toBe("level");
  });

  it("only has practice buttons on the cards", () => {
    const { title, cards } = describeStage(middlegame, {}).tasks;
    expect(title).toBe("What to work on next");
    expect(cards.map(({ practise }) => practise)).toEqual([
      {
        label: "Practise these 3",
        href: "/practice?stage=middlegame&task=moved-into-attack",
      },
    ]);
  });

  it("colours only the openings that went wrong", () => {
    const opening: StageDetails = {
      stage: "opening",
      groups: [{ id: "black d5" }, { id: "white e4" }],
      items: [
        { group: "black d5", filter: "black", isBad: true, move: moves[0] },
        { group: "black d5", filter: "black", isBad: false },
        { group: "white e4", filter: "white", isBad: false },
      ],
      tasks: [],
    };
    const view = describeStage(opening, {});
    expect(view.headline).toEqual({
      first: "Your only bad start came",
      second: "from 1…d5.",
    });
    expect(view.mistake?.title).toBe("Behind after 1…d5");
    const [first, second] = view.chart!.bars;
    expect(first.value).toBe("1/2");
    expect(first).toMatchObject({ amount: 1, of: 2 });
    expect(second).toMatchObject({ amount: 0, disabled: true });

    const asWhite = describeStage(opening, { filter: "white" });
    expect(asWhite.mistake).toBeUndefined();
    expect(asWhite.empty).toBe("You were never behind as White.");
  });

  it("has words for a stage without blunders, or without moves", () => {
    const describeEmpty = (played: number) =>
      describeStage(
        {
          stage: "endgame",
          groups: played ? [{ id: "rooks", moves: played }] : [],
          items: [],
          tasks: [],
        },
        {}
      );
    expect(describeEmpty(12).headline.first).toBe("No blunders here.");
    expect(describeEmpty(0).headline.first).toBe("None of your games");
    expect(describeEmpty(0).chart).toBeUndefined();
  });
});

describe("describeSet", () => {
  it("names what is being practised", () => {
    expect(describeSet(middlegame, { group: "level" })).toBe("It was level");
    expect(describeSet(middlegame, { task: "moved-into-attack" })).toBe(
      "Moved into attack"
    );
    expect(describeSet(middlegame, { group: "nonsense" })).toBe(
      "Moves to practise"
    );
  });
});
