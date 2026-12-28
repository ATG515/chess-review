import { describe, expect, it, vi } from "vitest";
import { type CourseMove, loadOpeningCourse } from "@/lib/learn";
import { describeEnd, describePractice, describeResults } from "./describe";
import { judge } from "./judge";
import {
  type Course,
  linesToPractise,
  MOST_LINES,
  movesBefore,
  nameMove,
  pickLines,
  sideOf,
} from "./lines";
import { practiceReducer, type PracticeEvent, startPractice } from "./practice";
import { boardAt } from "./useOpeningPractice";

const course: Course = (await loadOpeningCourse("italian"))!;

const longest = (move: CourseMove): string =>
  move.next?.[0] ? `${move.san} ${longest(move.next[0])}` : move.san;
const lineOf = (san: string) =>
  longest(course.lines.find((line) => line.san === san)!);
const BC5 = lineOf("Bc5");
const NF6 = lineOf("Nf6");

const practise = (moves: string, events: PracticeEvent[]) =>
  events.reduce(
    practiceReducer,
    startPractice(linesToPractise(course, { seen: [{ moves }] }))
  );
const noEngine = () => Promise.reject(new Error("Not needed"));

describe("the lines to practise", () => {
  it("has seen and half seen lines", () => {
    const half = NF6.split(" ").slice(0, 2).join(" ");
    const lines = linesToPractise(course, {
      seen: [{ moves: BC5 }],
      halfway: [{ moves: half }],
    });
    expect(lines.map(({ moves }) => moves)).toEqual([BC5, half]);
  });

  it("stops at the player's own move, and under its saved name", () => {
    const saved = BC5.split(" ").slice(0, 3).join(" ");
    const [line] = linesToPractise(course, {
      seen: [],
      halfway: [{ moves: saved }],
    });
    expect(line.moves).toBe(saved);
    expect(line.path).toHaveLength(2);
  });

  it("leaves out the start of a line that is there in full, and lost moves", () => {
    const start = BC5.split(" ").slice(0, 2).join(" ");
    const lines = linesToPractise(course, {
      seen: [{ moves: start }, { moves: BC5 }, { moves: "a6 a4" }],
      halfway: [{ moves: BC5 }],
    });
    expect(lines.map(({ moves }) => moves)).toEqual([BC5]);
  });

  it("brings needed lines up more often, and never too many", () => {
    const [line] = linesToPractise(course, { seen: [{ moves: BC5 }] });
    const lines = Array.from({ length: 20 }, (_, i) => ({
      ...line,
      moves: String(i),
    }));
    const isNeeded = ({ moves }: { moves: string }) => Number(moves) < 10;
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let needed = 0;
    for (let i = 0; i < 200; i++) {
      const picked = pickLines(lines, isNeeded, random);
      expect(new Set(picked).size).toBe(MOST_LINES);
      needed += picked.filter(isNeeded).length;
    }
    expect(needed / (200 * MOST_LINES)).toBeGreaterThan(0.6);
  });

  it("knows the side and names moves for both colours", () => {
    expect(sideOf(course)).toBe("white");
    expect(sideOf({ start: "e4 c6" })).toBe("black");
    expect(nameMove(course, 0, "Bc5")).toBe("3…Bc5");
    expect(nameMove(course, 1, "c3")).toBe("4.c3");
    expect(nameMove({ start: "e4 c6" }, 0, "d4")).toBe("2.d4");
  });
});

describe("a line from memory", () => {
  it("never names the line before it ends", () => {
    let state = practise(BC5, []);
    while (state.phase.name !== "ended") {
      for (const type of ["hint", "show"] as const) {
        if (state.phase.name !== "ask") break;
        const { first, second, text } = describePractice(
          course,
          practiceReducer(state, { type })
        );
        expect(`${first} ${second} ${text}`).not.toContain("3…Bc5");
      }
      state = practiceReducer(state, {
        type: state.phase.name === "reply" ? "replied" : "right",
      });
    }
    expect(describePractice(course, state).text).toBe(
      "You were playing against 3…Bc5."
    );
    expect(state.results).toEqual([{ line: state.lines[0], slips: [] }]);
  });

  it("counts a wrong move, a hint and a shown move once per move", () => {
    const tried = { san: "h3", uci: "h2h3", fen: "", text: "", sound: false };
    const state = practise(BC5, [
      { type: "replied" },
      { type: "tried", tried },
      { type: "again" },
      { type: "hint" },
      { type: "show" },
      { type: "right" },
      { type: "replied" },
      { type: "hint" },
    ]);
    expect(state.slips).toEqual([1, 3]);
  });

  it("doesn't count a sound move as a slip, or call it wrong", () => {
    const tried = {
      san: "d3",
      uci: "d2d3",
      fen: "",
      text: "Your d3 protects e4.",
      sound: true,
    };
    const state = practise(BC5, [
      { type: "replied" },
      { type: "tried", tried },
    ]);
    expect(state.slips).toEqual([]);
    expect(describePractice(course, state)).toMatchObject({
      tag: { label: "Good move" },
      first: "That works too,",
      tone: "danger",
    });
  });

  it("says a branch is learnt only when all of it came from memory", () => {
    const play = (moves: string, slips: PracticeEvent[] = []) => {
      let state = practise(moves, [{ type: "replied" }, ...slips]);
      while (state.phase.name !== "ended") {
        state = practiceReducer(state, {
          type: state.phase.name === "reply" ? "replied" : "right",
        });
      }
      return describePractice(course, state).tag?.label;
    };
    expect(play(BC5)).toBe("Branch learnt");
    expect(play(BC5, [{ type: "hint" }])).toBe("Branch finished");
    const half = BC5.split(" ").slice(0, 2).join(" ");
    expect(play(half)).toBe("Branch finished");
  });

  it("goes on to the next line, and can stop early", () => {
    const lines = linesToPractise(course, {
      seen: [{ moves: BC5 }, { moves: NF6 }],
    });
    const first = startPractice(lines);
    const second = practiceReducer(first, { type: "next" });
    expect(second).toMatchObject({ index: 1, step: 0, slips: [] });
    expect(practiceReducer(second, { type: "next" }).isDone).toBe(true);
    expect(practiceReducer(first, { type: "stop" }).isDone).toBe(true);
  });
});

describe("the end of practice", () => {
  const [bc5, nf6] = linesToPractise(course, {
    seen: [{ moves: BC5 }, { moves: NF6 }],
  });

  it("names the lines and what was missed", () => {
    const results = [
      { line: bc5, slips: [3] },
      { line: nf6, slips: [] },
    ];
    const missed = nameMove(course, 3, bc5.path[3].san);
    expect(describeResults(course, results)).toMatchObject([
      { name: "3…Bc5", text: `You missed ${missed}`, isClean: false },
      { name: "3…Nf6", text: "Learnt, all from memory", isClean: true },
    ]);
    expect(describeEnd(results).first).toBe("1 of 2 branches");
  });
});

describe("judging a move", () => {
  it("knows the course's other moves without the engine", async () => {
    const { fen } = boardAt(course.start.split(" ").slice(0, -1));
    const getEngine = vi.fn(noEngine);
    const known = [
      {
        san: "Bb5",
        why: "Presses the knight",
        say: { first: "", second: "", text: "" },
      },
    ];
    await expect(
      judge({ fen, uci: "f1b5", side: "white" }, known, getEngine)
    ).resolves.toMatchObject({
      sound: true,
      text: "Your Bb5 presses the knight.",
    });
    expect(getEngine).not.toHaveBeenCalled();
  });

  it("plays every line of the course on a legal board", () => {
    const lines = linesToPractise(course, {
      seen: course.lines.map((line) => ({ moves: longest(line) })),
    });
    for (const line of lines) {
      expect(() =>
        boardAt(movesBefore(course, line, line.path.length))
      ).not.toThrow();
    }
  });
});
