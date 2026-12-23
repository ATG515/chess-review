import { describe, expect, it } from "vitest";
import type { OpeningNode, StageDetails } from "@/lib/stats";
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
    expect(view.openings).toEqual({
      trail: [{ id: "", label: "All first moves" }],
      bars: [
        {
          id: "1…c6",
          label: "1…c6",
          games: 7,
          ahead: 2,
          level: 2,
          behind: 3,
          opens: true,
        },
        {
          id: "1…g6",
          label: "1…g6",
          games: 2,
          ahead: 0,
          level: 0,
          behind: 2,
          opens: false,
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
    expect(view.openings?.trail).toEqual([
      { id: "", label: "All first moves" },
      { id: "1…c6", label: "1…c6" },
      { id: "1…c6/Caro-Kann", label: "Caro-Kann" },
    ]);
    expect(view.openings?.bars.map(({ id }) => id)).toEqual([
      "1…c6/Caro-Kann/Exchange",
      "1…c6/Caro-Kann/2 g4",
    ]);
  });

  it("keeps a bar that can't be split among the others", () => {
    const view = describeStage(opening, { filter: "black", group: "1…g6" });
    expect(view.openings?.bars).toHaveLength(2);
    expect(view.openings?.selected).toBe("1…g6");
    expect(view.empty).toBe("You were never behind after 1…g6.");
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
