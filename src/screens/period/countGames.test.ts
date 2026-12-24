import { describe, expect, it } from "vitest";
import type { GameRecord } from "@/core";
import { countGames, describeCount, suggestPeriod } from "./countGames";

const NOW = new Date("2026-12-24T12:00:00");
const DAY = 24 * 60 * 60 * 1000;

/** So many games, one every `apart` days, the newest first. */
const play = (count: number, apart: number, timeClass = "rapid") =>
  Array.from(
    { length: count },
    (_, i) =>
      ({
        source: "chesscom",
        userSide: "white",
        timeClass,
        endedAt: new Date(NOW.getTime() - i * apart * DAY).toISOString(),
      }) as GameRecord
  );
const find = (counts: ReturnType<typeof countGames>, value: string) =>
  counts.find((item) => item.value === value)!;

describe("counting", () => {
  it("knows a period once something older is here", () => {
    const counts = countGames(play(50, 1), false, NOW);
    expect(find(counts, "month")).toMatchObject({
      games: 31,
      isComplete: true,
    });
    expect(find(counts, "3-months")).toMatchObject({
      games: 50,
      isComplete: false,
    });
    expect(find(countGames(play(50, 1), true, NOW), "all").isComplete).toBe(
      true
    );
  });

  it("counts every kind, but only the main one has to be checked", () => {
    const games = [...play(30, 1), ...play(12, 1, "blitz")];
    expect(find(countGames(games, true, NOW), "month")).toMatchObject({
      games: 42,
      main: 30,
    });
  });
});

describe("the first choice", () => {
  it("is three months for someone who plays often", () => {
    expect(suggestPeriod(countGames(play(100, 1), true, NOW), false)).toBe(
      "3-months"
    );
  });
  it("is longer for someone who doesn't", () => {
    expect(suggestPeriod(countGames(play(40, 15), true, NOW), false)).toBe(
      "year"
    );
    expect(suggestPeriod(countGames(play(4, 15), true, NOW), false)).toBe(
      "all"
    );
  });
  it("is the last month on a phone, unless that has too few games", () => {
    const suggest = (count: number, apart: number) =>
      suggestPeriod(countGames(play(count, apart), true, NOW), true);
    expect(suggest(100, 1)).toBe("month");
    expect(suggest(40, 5)).toBe("3-months");
    expect(suggest(4, 15)).toBe("all");
  });
});

describe("in words", () => {
  const count = {
    value: "year",
    label: "Last year",
    isComplete: true,
  } as const;
  it.each([
    [0, 0, "No games", "Too few to see your patterns"],
    [1, 1, "1 game", "Too few to see your patterns"],
    [96, 60, "96 games", "Takes about 5 minutes to check"],
    [
      1240,
      1100,
      "1,240 games",
      "The newest 500 take about 45 minutes to check",
    ],
  ])("%s games, %s of the main kind", (games, main, note, detail) => {
    expect(describeCount({ ...count, games, main }, 5000)).toEqual({
      count: note,
      detail,
    });
  });
  it("says when it is still counting", () => {
    const some = { ...count, games: 300, main: 200, isComplete: false };
    expect(describeCount(some, 5000)).toEqual({
      count: "300+ games",
      detail: "Still counting",
    });
  });
});
