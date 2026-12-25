import { describe, expect, it } from "vitest";
import {
  type BlunderGroup,
  type BlunderNode,
  getMomentId,
  type MoveInGame,
  type StageDetails,
} from "@/lib/stats";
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

const createNode = (
  id: string,
  group: BlunderGroup,
  [better, level, worse]: [number, number, number],
  change: Partial<BlunderNode> = {}
): BlunderNode => ({
  id,
  group,
  count: better + level + worse,
  standings: { better, level, worse },
  moves: [],
  children: [],
  ...change,
});

const middlegame: StageDetails = {
  stage: "middlegame",
  played: 27,
  blunders: createNode("all", { kind: "all" }, [3, 1, 1], {
    moves,
    children: [
      createNode(
        "left-something-to-take",
        { kind: "cause", cause: "left-something-to-take" },
        [2, 1, 1],
        {
          moves,
          children: [
            createNode("moved", { kind: "taken", was: "moved" }, [2, 1, 0], {
              moves: moves.slice(0, 2),
            }),
            createNode(
              "attacked",
              { kind: "taken", was: "attacked" },
              [0, 0, 1]
            ),
          ],
        }
      ),
      createNode(
        "weakened-position",
        { kind: "cause", cause: "weakened-position" },
        [1, 0, 0]
      ),
    ],
  }),
  tasks: [{ kind: "moved-into-attack", of: 3, moves, picked: moves }],
};

describe("describeStage", () => {
  it("starts with a bar for each reason", () => {
    const view = describeStage(middlegame, {});
    expect(view.headline).toEqual({
      first: "4 of your 5 blunders came",
      second: "from leaving something to be taken.",
    });
    expect(view.chart).toMatchObject({
      trail: [{ id: "", label: "All reasons" }],
      bars: [
        {
          id: "left-something-to-take",
          label: "Left something to be taken",
          count: 4,
          ahead: 2,
          level: 1,
          behind: 1,
          opens: true,
        },
        { id: "weakened-position", opens: false },
      ],
    });
    expect(view.chart?.selected).toBeUndefined();
    expect(view.mistake).toMatchObject({
      title: "Your blunders",
      number: 1,
      of: 3,
      pickedFrom: 5,
      text: "Na3 lost your knight to the rook.",
      source: "Move 11 against Bo",
      threat: { from: "a8", to: "a3", takes: true },
      practise: { href: "/practice?stage=middlegame" },
    });
    expect(view.previous).toBeUndefined();
    expect(view.next).toBe(getMomentId(moves[1]));
  });

  it("goes down into a reason, and keeps its last level in view", () => {
    const view = describeStage(middlegame, {
      group: "left-something-to-take",
    });
    expect(view.chart?.trail.map(({ label }) => label)).toEqual([
      "All reasons",
      "Left something to be taken",
    ]);
    expect(view.chart?.bars.map(({ label }) => label)).toEqual([
      "Moved into attack",
      "Already under attack",
    ]);

    const last = describeStage(middlegame, {
      group: "left-something-to-take/moved",
    });
    expect(last.chart?.bars).toEqual(view.chart?.bars);
    expect(last.chart?.selected).toBe("left-something-to-take/moved");
    expect(last.mistake).toMatchObject({
      title: "Moved into attack",
      of: 2,
      pickedFrom: 3,
      practise: {
        label: "Practise both",
        href: "/practice?stage=middlegame&group=left-something-to-take%2Fmoved",
      },
    });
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

  it("has words for a stage without blunders, or without moves", () => {
    const describeEmpty = (played: number) =>
      describeStage(
        {
          stage: "endgame",
          played,
          blunders: createNode("all", { kind: "all" }, [0, 0, 0]),
          tasks: [],
        },
        {}
      );
    expect(describeEmpty(12).headline.first).toBe("No blunders here.");
    expect(describeEmpty(0).headline.first).toBe("None of your games");
    expect(describeEmpty(0).chart).toBeUndefined();
  });
});

describe("the time bars", () => {
  const timed: StageDetails = {
    stage: "endgame",
    played: 4,
    tasks: [],
    blunders: createNode("all", { kind: "all" }, [2, 0, 0], {
      moves,
      children: [
        createNode(
          "walked-into-tactic",
          { kind: "cause", cause: "walked-into-tactic" },
          [2, 0, 0],
          {
            moves,
            children: [
              createNode(
                "5-to-10",
                { kind: "time", time: "5-to-10" },
                [2, 0, 0],
                {
                  moves,
                }
              ),
            ],
          }
        ),
      ],
    }),
  };

  it("say how long the player thought", () => {
    const group = "walked-into-tactic/5-to-10";
    const { chart, mistake } = describeStage(timed, { group });
    expect(chart?.bars).toMatchObject([
      { label: "Thought for 5 to 10 seconds" },
    ]);
    expect(mistake?.title).toBe("Thought for 5 to 10 seconds");
    expect(describeSet(timed, { group })).toBe("Thought for 5 to 10 seconds");
  });
});

describe("describeSet", () => {
  it("offers other blunders when no better move is known", () => {
    const { mistake, empty } = describeStage(middlegame, {
      group: "weakened-position",
    });
    expect(mistake).toBeUndefined();
    expect(empty).toMatchObject({
      note: "1 blunder",
      isGood: false,
      headline: { first: "Nothing to practise", second: "from here." },
      next: {
        label: "See other blunders",
        choice: { group: "left-something-to-take" },
      },
    });
  });

  it("names what is being practised", () => {
    expect(describeSet(middlegame, { group: "weakened-position" })).toBe(
      "Weakened your position"
    );
    expect(describeSet(middlegame, { task: "moved-into-attack" })).toBe(
      "Moved into attack"
    );
    expect(describeSet(middlegame, { group: "nonsense" })).toBe(
      "Your blunders"
    );
  });
});
