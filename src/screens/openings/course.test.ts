import { describe, expect, it } from "vitest";
import {
  loadOpeningCourse,
  loadOpeningLesson,
  type OpeningCourse,
  type OpeningLesson,
} from "@/lib/learn";
import type { OpeningProgress } from "@/lib/progress";
import {
  branchesOf,
  countLines,
  findNextPath,
  findNextReply,
  findOpeningHead,
  labelOf,
  movesAfter,
  nextOnTheWay,
  replayMoves,
  splitMoves,
  whyInOpening,
} from "./course";
import { mapOf } from "./mapOf";

const course = (await loadOpeningCourse("italian")) as OpeningCourse;
const at = "2026-01-01T00:00:00Z";
const progress = (
  seen: string[],
  halfway: string[] = [],
  learnt: string[] = []
): OpeningProgress => ({
  opening: "italian",
  startedAt: at,
  lastAt: at,
  practised: [],
  seen: seen.map((moves) => ({ moves, seenAt: at })),
  learnt: learnt.map((moves) => ({ moves })),
  halfway: halfway.map((moves) => ({ moves, reachedAt: at })),
});
const branches = branchesOf(course).map((path) => path.join(" "));
const firstOf = (san: string) =>
  branches.find((moves) => moves.startsWith(`${san} `))!;

describe("the course", () => {
  it("names moves the way they are printed", () => {
    expect(labelOf(4, "Bc4")).toBe("3.Bc4");
    expect(labelOf(5, "Bc5")).toBe("3…Bc5");
    expect(findOpeningHead("kings-gambit")?.name).toBe("King’s Gambit");
    expect(findOpeningHead("nothing")).toBeUndefined();
  });

  it("knows what can follow, and when a move has left it", () => {
    expect(movesAfter(course, [])).toHaveLength(course.lines.length);
    expect(movesAfter(course, ["Bc5"])?.[0].san).toBe("c3");
    expect(movesAfter(course, ["Bc5", "a4"])).toBeUndefined();
  });

  it("stops at a move that can’t be played", () => {
    expect(replayMoves(["e4", "e4", "e5"]).fens).toHaveLength(2);
  });
});

describe("the opening's own moves", () => {
  it("have a reason, and the empty board before them has none", async () => {
    const lesson = (await loadOpeningLesson("italian")) as OpeningLesson;
    const start = splitMoves(course.start);
    expect(whyInOpening(lesson, start, 0)).toMatch(/^[A-Z]/);
    expect(whyInOpening(lesson, start, -1)).toBeUndefined();
  });

  it("lead to the line that is learnt, until the player leaves it", () => {
    const goal = ["e4", "e5", "Nf3"];
    expect(nextOnTheWay(goal, [])).toBe("e4");
    expect(nextOnTheWay(goal, ["e4", "e5"])).toBe("Nf3");
    expect(nextOnTheWay(goal, ["e4", "c5"])).toBeUndefined();
    expect(nextOnTheWay(goal, [...goal, "Nc6"])).toBeUndefined();
  });
});

describe("what comes next", () => {
  const replies = course.lines.map(({ san }) => san);

  it("starts with the first line", () => {
    expect(findNextPath(course, undefined)).toEqual([replies[0]]);
    expect(findNextReply(replies, undefined)).toBe(replies[0]);
  });

  it("goes on where the player stopped", () => {
    const known = progress([firstOf(replies[0])], ["Bc5 c3"]);
    expect(findNextPath(course, known)).toEqual(["Bc5", "c3"]);
    expect(findNextReply(replies, known)).toBe("Bc5");
  });

  it("skips what is seen", () => {
    const known = progress([firstOf(replies[0])]);
    expect(findNextPath(course, known)).toEqual([replies[1]]);
    expect(countLines(replies, known)).toEqual({
      lines: replies.length,
      seen: 1,
      learnt: 0,
    });
  });

  it("offers the other branches once every line is seen", () => {
    const known = progress(replies.map(firstOf));
    const next = findNextPath(course, known)!;
    expect(branches.some((moves) => moves.startsWith(next.join(" ")))).toBe(
      true
    );
    expect(findNextReply(replies, known)).toBeUndefined();
    expect(findNextPath(course, progress(branches))).toBeUndefined();
  });
});

describe("the map", () => {
  it("gives every move a place of its own", () => {
    const { nodes } = mapOf(course, "white", () => undefined, undefined);
    const places = nodes.map(({ column, row }) => `${column} ${row}`);
    expect(new Set(places).size).toBe(places.length);
    expect(nodes.filter(({ column }) => column === 0)).toHaveLength(
      course.lines.length
    );
  });

  it("shows what is seen, learnt and fading, and where the player is", () => {
    const { nodes } = mapOf(
      course,
      "white",
      () => undefined,
      progress([firstOf("Bc5"), firstOf("d6")], [], [firstOf("Bc5")]),
      ["Nf6"],
      new Date("2026-02-01")
    );
    const stateOf = (id: string) => nodes.find((n) => n.id === id)?.state;
    expect(stateOf("Bc5")).toBe("fading");
    expect(stateOf("d6")).toBe("seen");
    expect(stateOf("Nf6")).toBe("current");
    expect(stateOf("h6")).toBe("new");
  });
});
