import { expect, it } from "vitest";
import { getPremoves } from "./premoves";

it("looks through pieces, which may have moved by then", () => {
  const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const black = getPremoves(start, "b");
  expect(black.get("e7")).toEqual(["e6", "e5", "d6", "f6"]);
  expect(black.get("a8")).toContain("a1");
  // Taking back on a square where your own piece is now.
  expect(black.get("d8")).toContain("d7");
  expect(black.get("e8")).toEqual(expect.arrayContaining(["g8", "c8"]));
  expect(black.has("e2")).toBe(false);
});

it("only castles while that is still allowed", () => {
  const king = getPremoves("4k3/8/8/8/8/8/8/4K2R b K - 0 1", "w").get("e1");
  expect(king).toContain("g1");
  expect(king).not.toContain("c1");
});
