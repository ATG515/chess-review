import { describe, expect, it, vi } from "vitest";
import { describeTime } from "../game-words";
import { describeAsking, describeUpdate } from "./describeUpdate";

const now = new Date(2026, 11, 23, 16, 8);
const at = (day: number, hours: number, minutes: number) =>
  new Date(2026, 11, day, hours, minutes).toISOString();
const NOTHING = { newGames: 0, answered: true, site: "chesscom" as const };

it("names every site it asks once", () => {
  const ann = { site: "chesscom" as const, username: "Ann" };
  const bob = { site: "chesscom" as const, username: "Bob" };
  const cy = { site: "lichess" as const, username: "Cy" };
  expect(describeAsking([ann, bob])).toBe("Asking Chess.com for new games…");
  expect(describeAsking([ann, cy])).toBe(
    "Asking Chess.com and Lichess for new games…"
  );
});

describe("what came of it", () => {
  const describeIt = (update: object) =>
    describeUpdate({ ...NOTHING, ...update }, { now }).message;

  it("says how old the site's list is, unless it is new or unknown", () => {
    expect(describeIt({})).toBe("No new games on Chess.com");
    expect(describeIt({ listedAt: at(23, 16, 7) })).toBe(
      "No new games on Chess.com"
    );
    expect(describeIt({ listedAt: at(23, 15, 49) })).toContain(
      `last updated its list at ${describeTime(at(23, 15, 49))}.`
    );
    expect(describeIt({ listedAt: at(22, 15, 49) })).toContain(
      "its list yesterday."
    );
    expect(describeIt({ listedAt: at(20, 15, 49) })).toContain("on 20 Dec.");
  });

  it("says when to try again", () => {
    const retryAt = now.getTime() + 90_000;
    expect(describeIt({ answered: false, retryAt })).toBe(
      "Chess.com isn’t answering. Try again in 2 minutes."
    );
    expect(describeIt({ answered: false, newGames: 2 })).toBe(
      "2 new games. Chess.com isn’t answering. Try again in a moment."
    );
  });

  it("leads to the new games", () => {
    const onSee = vi.fn();
    const { message, action } = describeUpdate(
      { ...NOTHING, newGames: 1 },
      { onSee, now }
    );
    expect(message).toBe("1 new game");
    expect(action).toEqual({ label: "See it", onSelect: onSee });
  });
});
