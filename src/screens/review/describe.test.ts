import { describe, expect, it } from "vitest";
import { type GameAnalysis, MOVE_QUALITIES } from "@/core";
import {
  clocksAt,
  couldBeBetter,
  momentsOf,
  moveLabel,
  splitHeadline,
} from "./describe";

describe("splitHeadline", () => {
  it.each([
    ["You left your rook unguarded.", "You left your rook", "unguarded."],
    [
      "Black can take on f3 and open up your king.",
      "Black can take on f3",
      "and open up your king.",
    ],
    ["Your only move.", "Your only move.", undefined],
  ])("%s", (text, first, second) => {
    expect(splitHeadline(text)).toEqual({ first, second });
  });
});

it("numbers moves from any starting position", () => {
  expect(moveLabel({}, 37, "Qg3")).toBe("19. Qg3");
  expect(moveLabel({}, 38, "Qxa1+")).toBe("19… Qxa1+");
  const startFen = "4k3/8/8/8/8/8/8/4K2R b K - 0 30";
  expect(moveLabel({ startFen }, 1, "Kd7")).toBe("30… Kd7");
  expect(moveLabel({ startFen }, 2, "O-O")).toBe("31. O-O");
});

it("finds what each clock said at a move", () => {
  const game = { timeControl: "600+5", clocks: [598, 595, 590] };
  expect(clocksAt(game, 0)).toEqual({ white: 600, black: 600 });
  expect(clocksAt(game, 1)).toEqual({ white: 598, black: 600 });
  expect(clocksAt(game, 3)).toEqual({ white: 590, black: 595 });
  expect(clocksAt({ timeControl: "600" }, 1)).toEqual({});
});

it("offers another try only where a clearly better move was missed", () => {
  expect(MOVE_QUALITIES.filter(couldBeBetter).sort()).toEqual([
    "blunder",
    "good",
    "inaccuracy",
    "mistake",
  ]);
});

it("marks only brilliant moves, great moves, misses and blunders on the graph", () => {
  const moves = MOVE_QUALITIES.map((quality) => ({ quality }));
  const marked = momentsOf({ moves } as GameAnalysis);
  expect(marked.map(({ quality }) => quality).sort()).toEqual([
    "blunder",
    "brilliant",
    "great",
    "mistake",
  ]);
});
