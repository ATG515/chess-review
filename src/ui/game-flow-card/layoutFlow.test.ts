import { describe, expect, it } from "vitest";
import { type FlowStep, layoutFlow } from "./layoutFlow";

const step = (games: Record<string, number>): FlowStep => ({
  title: "",
  shortTitle: "",
  nodes: Object.entries(games).map(([id, count]) => ({
    id,
    label: id,
    games: count,
    tone: "draw",
  })),
});

const SIZES = { top: 40, bars: 100, gap: 10 };

describe("layoutFlow", () => {
  const { columns, bands, height } = layoutFlow(
    [
      step({ a: 6, b: 3, c: 1 }),
      step({ d: 5, none: 0, e: 5 }),
      step({ f: 10 }),
    ],
    [
      [
        { from: "b", to: "e", games: 3 },
        { from: "a", to: "d", games: 4 },
        { from: "a", to: "e", games: 2 },
        { from: "c", to: "d", games: 1 },
      ],
      [
        { from: "d", to: "f", games: 5 },
        { from: "e", to: "f", games: 5 },
      ],
    ],
    SIZES
  );

  it("gives every game the same height, and leaves out empty bars", () => {
    expect(columns[0].map((node) => node.height)).toEqual([60, 30, 10]);
    expect(columns[1].map(({ id }) => id)).toEqual(["d", "e"]);
  });

  it("doubles the gap when there are only two bars", () => {
    expect(columns[0][1].y).toBe(110);
    expect(columns[1][1].y).toBe(110);
  });

  it("fills each bar with its bands, without gaps or overlaps", () => {
    for (const [index, side] of [
      [0, "toY"],
      [1, "fromY"],
    ] as const) {
      for (const node of columns[1]) {
        const inside = bands[index]
          .filter((band) => band[side] >= node.y && band[side] < node.y + 50)
          .sort((a, b) => a[side] - b[side]);
        let y = node.y;
        for (const band of inside) {
          expect(band[side]).toBe(y);
          y += band.height;
        }
        expect(y).toBe(node.y + node.height);
      }
    }
  });

  it("ends at the lowest bar", () => {
    expect(height).toBe(160);
  });

  it("copes with no games", () => {
    const empty = layoutFlow([step({}), step({}), step({})], [[], []], SIZES);
    expect(empty.height).toBe(40);
  });
});
