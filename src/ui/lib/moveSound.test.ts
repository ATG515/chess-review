import { expect, it } from "vitest";
import { knock, soundBetween } from "./moveSound";

it.each([
  ["move", undefined],
  ["capture", undefined],
  ["move", "check"],
  ["capture", "check"],
  ["move", "checkmate"],
  ["capture", "checkmate"],
] as const)("%s, %s starts and ends in silence", (kind, attack) => {
  const sound = knock(kind, 44100, attack);
  expect(Math.abs(sound[0])).toBeLessThan(0.01);
  expect(Math.abs(sound.at(-1)!)).toBeLessThan(0.01);
  const loudest = sound.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  expect(loudest).toBeCloseTo(0.8);
});

it("hears when a piece is taken, but not when it comes back", () => {
  const before = "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1";
  const after = "4k3/8/8/3P4/8/8/8/4K3 b - - 0 1";
  expect(soundBetween(before, after)).toBe("capture");
  expect(soundBetween(after, before)).toBe("move");
});
