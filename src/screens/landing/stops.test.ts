import { describe, expect, it } from "vitest";
import { followPushes, nearestStop, wheelStop } from "./stops";

const STOPS = [1000, 1800, 2600];

describe("wheelStop", () => {
  it("lets the page scroll while the stops are out of reach", () => {
    expect(wheelStop(STOPS, 200, 100)).toBeUndefined();
    expect(wheelStop(STOPS, 4000, -100)).toBeUndefined();
  });

  it("catches the page at the first stop it reaches, from both sides", () => {
    expect(wheelStop(STOPS, 850, 100)).toBe(0);
    expect(wheelStop(STOPS, 700, 5000)).toBe(0);
    expect(wheelStop(STOPS, 2750, -100)).toBe(2);
    expect(wheelStop(STOPS, 3500, -5000)).toBe(2);
  });

  it("goes one stop at a time, however hard the push", () => {
    expect(wheelStop(STOPS, 1000, 1)).toBe(1);
    expect(wheelStop(STOPS, 1000, 5000)).toBe(1);
    expect(wheelStop(STOPS, 1800.4, 100)).toBe(2);
    expect(wheelStop(STOPS, 2600, -5000)).toBe(1);
    expect(wheelStop(STOPS, 1799.6, -100)).toBe(0);
  });

  it("never holds the reader past the first or the last stop", () => {
    expect(wheelStop(STOPS, 2600, 100)).toBeUndefined();
    expect(wheelStop(STOPS, 1000, -100)).toBeUndefined();
  });
});

it("finds the closest stop", () => {
  expect(nearestStop(STOPS, 0)).toBe(0);
  expect(nearestStop(STOPS, 1500)).toBe(1);
  expect(nearestStop(STOPS, 9000)).toBe(2);
});

describe("followPushes", () => {
  it("counts a swipe that dies away as one push", () => {
    const isNew = followPushes();
    const swipe = [90, 70, 52, 40, 28, 18, 10, 6, 3, 1];
    const news = swipe.map((delta, index) => isNew(delta, index * 16));
    expect(news.filter(Boolean)).toHaveLength(1);
  });

  it("hears a second swipe before the first has died away", () => {
    const isNew = followPushes();
    [90, 40, 12, 8].forEach((delta, index) => isNew(delta, index * 16));
    expect(isNew(30, 64)).toBe(true);
  });

  it("hears a pause, a turn back and a wheel that keeps turning", () => {
    const isNew = followPushes();
    isNew(20, 0);
    expect(isNew(10, 50)).toBe(false);
    expect(isNew(10, 300)).toBe(true);
    expect(isNew(-10, 316)).toBe(true);
    isNew(100, 332);
    expect(isNew(100, 380)).toBe(true);
  });
});
