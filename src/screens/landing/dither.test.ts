import { expect, it } from "vitest";
import { coverCrop, dither } from "./dither";

const picture = (value: number, side = 16) =>
  ({
    width: side,
    height: side,
    data: new Uint8ClampedArray(side * side * 4).fill(value),
  }) as unknown as ImageData;

const reds = (image: ImageData) =>
  [...image.data].filter((_, index) => index % 4 === 0);

it("uses three strengths of each colour only", () => {
  const target = picture(0);
  dither(picture(90), target);
  expect(new Set(reds(target))).toEqual(new Set([0, 128]));
  dither(picture(200), target);
  expect(new Set(reds(target))).toEqual(new Set([128, 255]));
});

it("starts black and lights up from the bottom", () => {
  const target = picture(0);
  dither(picture(255), target, { progress: 0 });
  expect(Math.max(...reds(target))).toBe(0);
  dither(picture(255), target, { progress: 0.4 });
  const rows = reds(target);
  const sum = (from: number) =>
    rows.slice(from, from + 64).reduce((total, value) => total + value, 0);
  expect(sum(192)).toBeGreaterThan(sum(0));
});

it("keeps the dots still while the picture moves", () => {
  const still = picture(0);
  const moved = picture(0);
  dither(picture(90), still);
  dither(picture(90), moved, { top: 5.3 });
  expect(moved.data).toEqual(still.data);
});

it("draws nothing for a picture outside the window", () => {
  const { from, to } = dither(picture(90), picture(0), { top: 500 });
  expect(to).toBe(from);
});

it("crops around the focus without leaving the picture", () => {
  const wide = { width: 1000, height: 500 };
  expect(coverCrop(wide, { width: 100, height: 100 }, 0.6)).toEqual({
    x: 350,
    y: 0,
    width: 500,
    height: 500,
  });
  expect(coverCrop(wide, { width: 100, height: 100 }, 1).x).toBe(500);
});
