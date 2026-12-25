import { describe, expect, it } from "vitest";
import type { GameChecksState } from "../game-checks";
import { describeBadge, describeTab, describeWait } from "./describeProgress";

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

  it("explains why games are checked again", () => {
    const again = { ...checking(30), isAgain: true };
    expect(describeWait(again, false).body).toContain("once more");
    expect(describeWait(again, false).body).toContain("Keep this tab open");
    expect(describeWait(again, true).body).toContain("pauses");
  });
});

describe("describeBadge", () => {
  it("promises only new players that they won't wait like this again", () => {
    const first = describeBadge({ ...checking(30), isFirst: true });
    expect(first?.label).toBe("First time only");
    expect(first?.note).toContain("again");
    expect(describeBadge({ ...checking(), phase: "collecting" })).toEqual(
      first
    );
    expect(describeBadge(checking(30))).toBeUndefined();
  });

  it("doesn't call it the first time when games are checked again", () => {
    const again = { ...checking(30), isFirst: true, isAgain: true };
    expect(describeBadge(again)).toEqual({ label: "Just this once" });
  });
});

it("says in the tab how far it is", () => {
  expect(describeTab(checking(6.1))).toBe("7 min left");
  expect(describeTab(checking())).toBe("Getting ready");
});
