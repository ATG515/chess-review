import { expect, it } from "vitest";
import { describeTime } from "../game-words";
import { describeNoNewGames } from "./describeNoNewGames";

const now = new Date(2026, 11, 23, 16, 8);
const at = (day: number, hours: number, minutes: number) =>
  new Date(2026, 11, day, hours, minutes).toISOString();

it("says how old the site's list is, unless it is new or unknown", () => {
  const describe = (listedAt?: string) =>
    describeNoNewGames("Chess.com", listedAt, now);

  expect(describe()).toBe("No new games");
  expect(describe(at(23, 16, 7))).toBe("No new games");
  expect(describe(at(23, 15, 49))).toBe(
    `Chess.com last updated its list at ${describeTime(at(23, 15, 49))}. Missing a game? Paste it in My games.`
  );
  expect(describe(at(20, 15, 49))).toContain("on 20 Dec.");
});
