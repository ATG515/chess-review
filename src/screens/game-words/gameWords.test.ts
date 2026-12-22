import { describe, expect, it } from "vitest";
import type { GameRecord } from "@/core";
import { describeDay, describeEnding, describeTime } from "./gameWords";

const end = (
  winner: GameRecord["winner"],
  ending: GameRecord["ending"],
  plies = 60
) =>
  describeEnding({
    userSide: "white",
    winner,
    ending,
    moves: Array<string>(plies).fill("e4"),
  });

describe("describeEnding", () => {
  it("speaks from the player's side", () => {
    expect(end("white", "resignation")).toBe("They resigned");
    expect(end("black", "resignation")).toBe("You resigned");
    expect(end("draw", "repetition")).toBe("Draw by repetition");
  });

  it("says after how many moves someone left a short game", () => {
    expect(end("white", "abandoned")).toBe("They left the game");
    expect(end("white", "abandoned", 17)).toBe("They left after 9 moves");
    expect(end("black", "abandoned", 2)).toBe("You left after 1 move");
  });

  it("copes with an ending it doesn't know", () => {
    expect(end("white", "unknown")).toBe("You won");
    expect(end("draw", "unknown")).toBe("Draw");
  });
});

// No "Z": these are times on the device's own clock.
describe("describeDay and describeTime", () => {
  const now = new Date("2026-12-22T00:30:00");

  it("uses words for the last two days", () => {
    expect(describeDay("2026-12-22T00:10:00", now)).toBe("today");
    expect(describeDay("2026-12-21T23:50:00", now)).toBe("yesterday");
    expect(describeDay("2026-12-20T23:50:00", now)).toBe("20 Dec");
    expect(describeDay("2025-09-02T12:00:00", now)).toBe("2 Sep 2025");
  });

  it("writes the time in twelve hours", () => {
    expect(describeTime("2026-12-22T00:05:00")).toBe("12:05 am");
    expect(describeTime("2026-12-22T21:39:00")).toBe("9:39 pm");
  });
});
