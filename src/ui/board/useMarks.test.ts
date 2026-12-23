import { expect, it } from "vitest";
import { type Mark, toggleMark } from "./useMarks";

const arrow: Mark = { from: "e2", to: "e4", color: "amber" };
const square: Mark = { from: "d5", to: "d5", color: "coral" };

it("adds a mark, and takes it away when it is drawn again", () => {
  const both = toggleMark([arrow], square);
  expect(both).toEqual([arrow, square]);
  expect(toggleMark(both, arrow)).toEqual([square]);
});

it("changes the colour instead of drawing twice", () => {
  const blue: Mark = { ...arrow, color: "blue" };
  expect(toggleMark([arrow, square], blue)).toEqual([square, blue]);
});
