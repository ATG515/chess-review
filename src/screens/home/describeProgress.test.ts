import { describe, expect, it } from "vitest";
import type { GameChecksState } from "../game-checks";
import {
  describeBadge,
  describeMore,
  describeTab,
  describeWait,
} from "./describeProgress";

const checking = (minutes?: number): GameChecksState => ({
  phase: "checking",
  collected: 90,
  toCheck: 90,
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

  it("names the wait for the first 100 games when there are more", () => {
    const state = { ...checking(40), toCheck: 500, checked: 20 };
    expect(describeWait(state, false).title).toBe(
      "First stats in about 7 minutes."
    );
    expect(describeTab(state)).toBe("7 min left");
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

describe("describeMore", () => {
  const more = (
    checked: number,
    {
      size = 100,
      toCheck = 500,
      ...change
    }: Partial<GameChecksState> & {
      size?: number;
    } = {}
  ) =>
    describeMore(
      {
        ...checking(40),
        toCheck,
        checked,
        batch: { size, measures: new Map() },
        ...change,
      },
      false
    );

  it("says how many games the stats are from, and when that changes", () => {
    expect(more(150)).toMatchObject({
      title: "Stats from 100 games so far",
      body: "Next update at 200 games, in about 6 minutes. Keep this tab open.",
      done: 150,
      total: 500,
      step: 100,
    });
    expect(more(150, { msLeft: undefined }).body).toContain(
      "at 200 games. Keep"
    );
    expect(more(210, { size: 200, toCheck: 219 }).body).toContain(
      "at 219 games,"
    );
  });

  it("says when the next stats are being worked out", () => {
    expect(more(201).body).toContain("Updating now.");
    expect(
      more(500, { size: 400, phase: "finishing", msLeft: 0 }).body
    ).toContain("Updating now.");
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
