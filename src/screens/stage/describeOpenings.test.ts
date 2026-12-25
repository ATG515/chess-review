import { describe, expect, it } from "vitest";
import type { MoveInGame, OpeningNode, StageDetails } from "@/lib/stats";
import { describeSet, describeStage } from "./describeStage";

const createNode = (
  name: string,
  [better, level, worse]: [number, number, number],
  change: Partial<OpeningNode> = {}
): OpeningNode => ({
  id: name || "other",
  kind: "line",
  level: "first-move",
  name,
  games: better + level + worse,
  standings: { better, level, worse },
  moves: [],
  children: [],
  ...change,
});

const caroKann = createNode("Caro-Kann", [2, 1, 3], {
  kind: "named",
  level: "opening",
  children: [
    createNode("Exchange", [2, 0, 1], { kind: "named", level: "variation" }),
    createNode("2 g4", [0, 1, 2], { level: "variation" }),
  ],
});

const opening: StageDetails = {
  stage: "opening",
  tasks: [],
  sides: {
    white: createNode("white", [2, 1, 1], {
      kind: "side",
      children: [createNode("1 e4", [2, 1, 1])],
    }),
    black: createNode("black", [2, 2, 5], {
      kind: "side",
      children: [
        createNode("1…c6", [2, 2, 3], {
          children: [
            caroKann,
            createNode("", [0, 1, 0], { kind: "other", level: "opening" }),
          ],
        }),
        createNode("1…g6", [0, 0, 2]),
      ],
    }),
  },
};

describe("the opening's screen", () => {
  it("starts on the side with the most bad starts", () => {
    const view = describeStage(opening, {});
    expect(view.headline).toEqual({
      first: "3 of your 6 bad starts came",
      second: "from 1…c6.",
    });
    expect(view.filter).toBe("black");
    expect(view.filters.map(({ label }) => label)).toEqual([
      "White 4",
      "Black 9",
    ]);
    expect(view.chart).toEqual({
      unit: "game",
      moment: "After move 10",
      trail: [{ id: "", label: "All first moves" }],
      bars: [
        {
          id: "1…c6",
          label: "1…c6",
          count: 7,
          ahead: 2,
          level: 2,
          behind: 3,
          opens: true,
          isCore: true,
        },
        {
          id: "1…g6",
          label: "1…g6",
          count: 2,
          ahead: 0,
          level: 0,
          behind: 2,
          opens: false,
          isCore: false,
        },
      ],
      selected: undefined,
    });
  });

  it("shows what a bar is made of, with the way back", () => {
    const view = describeStage(opening, {
      filter: "black",
      group: "1…c6/Caro-Kann",
    });
    expect(view.chart?.trail).toEqual([
      { id: "", label: "All first moves" },
      { id: "1…c6", label: "1…c6" },
      { id: "1…c6/Caro-Kann", label: "Caro-Kann" },
    ]);
    expect(view.chart?.bars.map(({ id }) => id)).toEqual([
      "1…c6/Caro-Kann/Exchange",
      "1…c6/Caro-Kann/2 g4",
    ]);
  });

  it("keeps a bar that can't be split among the others", () => {
    const view = describeStage(opening, { filter: "black", group: "1…g6" });
    expect(view.chart?.bars).toHaveLength(2);
    expect(view.chart?.selected).toBe("1…g6");
  });

  it("names what is being practised", () => {
    const nameOf = (group?: string) =>
      describeSet(opening, { filter: "black", group });
    expect(nameOf()).toBe("Behind as Black");
    expect(nameOf("1…c6")).toBe("Behind after 1…c6");
    expect(nameOf("1…c6/other")).toBe("Behind in other openings");
    expect(nameOf("1…c6/Caro-Kann")).toBe("Behind in Caro-Kann");
    expect(nameOf("1…c6/Caro-Kann/Exchange")).toBe(
      "Behind in Caro-Kann, Exchange"
    );
    expect(describeSet(opening, {})).toBe("Moves to practise");
  });
});

describe("when there is no bad start to show", () => {
  const toPractise = { bestMove: "e2e4", fault: {} } as MoveInGame;
  const line = ["e4", "d5"];
  const describeOnly = (
    standings: [number, number, number],
    change: Partial<OpeningNode> = {}
  ) =>
    describeStage(
      {
        stage: "opening",
        tasks: [],
        sides: {
          white: createNode("white", [0, 0, 0], { kind: "side" }),
          black: createNode("black", standings, {
            kind: "side",
            children: [createNode("1…d5", standings, { line, ...change })],
          }),
        },
      },
      { filter: "black", group: "1…d5" }
    ).empty;

  it("shows the only game as good news", () => {
    expect(describeOnly([1, 0, 0], { onlyGame: "chesscom:1" })).toMatchObject({
      title: "1…d5",
      note: "1 game",
      isGood: true,
      board: { side: "black", played: { from: "d7", to: "d5" } },
      headline: { first: "You were ahead", second: "after move 10." },
      gameHref: "/games/chesscom%3A1?move=2",
      next: undefined,
    });
  });

  it("counts several games", () => {
    const empty = describeOnly([3, 2, 0]);
    expect(empty.headline.first).toBe("Never behind");
    expect(empty.text).toBe("You were ahead in 3 games and level in 2.");
    expect(empty.gameHref).toBeUndefined();
    expect(describeOnly([3, 0, 0]).headline.first).toBe("Always ahead");
    expect(describeOnly([0, 3, 0]).headline.first).toBe("Always level");
  });

  it("doesn't call a bad start good news", () => {
    const empty = describeOnly([1, 0, 1]);
    expect(empty.isGood).toBe(false);
    expect(empty.headline.first).toBe("Nothing to practise");
  });

  it("leads to the nearest bad start, then up, then to the other side", () => {
    const bad = { moves: [toPractise] };
    const good = createNode("2 Nf3", [1, 0, 0]);
    const nextFrom = (siblings: OpeningNode[], aunts: OpeningNode[]) =>
      describeStage(
        {
          stage: "opening",
          tasks: [],
          sides: {
            white: createNode("white", [0, 0, 2], {
              kind: "side",
              children: [createNode("1 e4", [0, 0, 2], bad)],
            }),
            black: createNode("black", [1, 0, 0], {
              kind: "side",
              children: [
                createNode("1…d5", [1, 0, 0], {
                  children: [good, ...siblings],
                }),
                ...aunts,
              ],
            }),
          },
        },
        { filter: "black", group: "1…d5/2 Nf3" }
      ).empty.next;
    const sibling = createNode("2 d4", [0, 0, 1], bad);
    const aunt = createNode("1…c6", [0, 0, 3], bad);
    expect(nextFrom([sibling], [aunt])).toEqual({
      label: "See a bad start",
      choice: { filter: "black", group: "1…d5/2 d4" },
    });
    expect(nextFrom([], [aunt])).toEqual({
      label: "See bad starts",
      choice: { filter: "black", group: "1…c6" },
    });
    expect(nextFrom([], [])?.choice).toEqual({
      filter: "white",
      group: "1 e4",
    });
  });
});
