import { describe, expect, it } from "vitest";
import type { GameChecksState } from "../game-checks";
import { describeTab, describeWait } from "./describeProgress";

const checking = (minutes?: number): GameChecksState => ({
  phase: "checking",
  collected: 219,
  toCheck: 219,
  checked: 41,
  msLeft: minutes === undefined ? undefined : minutes * 60_000,
});

describe("describeWait", () => {
  it.each([
    [0.2, "Ready in less than a minute."],
    [6.1, "Ready in about 7 minutes."],
    [27, "Ready in about 30 minutes."],
    [56, "Ready in about an hour."],
    [70, "Ready in about an hour and a half."],
    [140, "Ready in about 2.5 hours."],
    [undefined, "Working out how long this takes."],
  ])("names a wait of %s minutes", (minutes, title) => {
    expect(describeWait(checking(minutes), false).title).toBe(title);
  });

  it("only sends people away where the checks go on without them", () => {
    expect(describeWait(checking(30), false).body).toContain("come back later");
    expect(describeWait(checking(30), true).body).toContain("pauses");
    expect(describeWait(checking(1), true).body).not.toContain("pauses");
  });

  it("says that a long wait isn't for every visit", () => {
    const again = { ...checking(30), isAgain: true };
    for (const isMobile of [false, true]) {
      expect(describeWait(checking(30), isMobile).body).toContain("only new");
      expect(describeWait(again, isMobile).body).toContain("only new");
      expect(describeWait(checking(1), isMobile).body).not.toContain(
        "only new"
      );
    }
  });

  it("explains why games are checked again", () => {
    const again = { ...checking(30), isAgain: true };
    expect(describeWait(again, false).body).toContain("once more");
    expect(describeWait(again, false).body).toContain("Keep this tab open");
    expect(describeWait(again, true).body).toContain("pauses");
  });
});

it("says in the tab how far it is", () => {
  expect(describeTab(checking(6.1))).toBe("7 min left");
  expect(describeTab(checking())).toBe("Getting ready");
});
