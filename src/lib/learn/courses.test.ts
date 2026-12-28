import { Chess } from "chess.js";
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  COURSES,
  loadOpeningCourse,
  loadOpeningLesson,
  OPENINGS,
  type CourseMove,
  type OpeningCourse,
  type ShownIdea,
  type Words,
} from "./index";

const split = (moves: string) => moves.split(" ");

/** The board after some moves. Throws if one of them isn't legal. */
const play = (moves: string[]) => {
  const chess = new Chess();
  for (const move of moves) expect(chess.move(move).san).toBe(move);
  return chess;
};

/** Every move of the lines, with the moves up to and with it. */
const eachMove = (
  moves: CourseMove[],
  before: string[]
): { move: CourseMove; path: string[] }[] =>
  moves.flatMap((move) => {
    const path = [...before, move.san];
    return [{ move, path }, ...eachMove(move.next ?? [], path)];
  });

const ideasOf = ({ pawns, keys, plans }: OpeningCourse): ShownIdea[] => [
  ...pawns.items,
  ...keys.items,
  ...plans.mine.items,
  ...plans.theirs.items,
];

const load = async (id: OpeningCourse["id"]) => {
  const course = await loadOpeningCourse(id);
  if (!course) throw new Error(`No course: ${id}`);
  return course;
};

it("lists every course there is a file for", () => {
  const files = readdirSync(path.join(import.meta.dirname, "courses"));
  expect(COURSES.map(({ id }) => `${id}.json`).sort()).toEqual(files.sort());
});

describe.each(COURSES)("the course for $id", ({ id, ...summary }) => {
  const side = OPENINGS.find((opening) => opening.id === id)!.side;

  it("says the same as the list", async () => {
    const { start, lines } = await load(id);
    const replies = lines.map((line) => [
      line.san,
      eachMove([line], []).filter(({ move }) => !move.next).length,
    ]);
    expect({ start, replies }).toEqual({
      ...summary,
      replies: Object.entries(summary.replies),
    });
  });

  it("starts and ends every line with the player's own move", async () => {
    const { start, lines } = await load(id);
    const own = side === "white" ? 1 : 0;
    expect(split(start).length % 2).toBe(own);
    const moves = eachMove(lines, split(start));
    for (const { move, path } of moves) {
      play(path);
      if (!move.next) expect(path.length % 2).toBe(own);
    }
    const paths = moves.map(({ path }) => path.join(" "));
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("has words that fit where they are shown", async () => {
    const course = await load(id);
    const { about, mainLine, pawns, keys, plans, lines, start } = course;
    const moves = eachMove(lines, []).map(({ move }) => move);
    const words: Words[] = [about, mainLine, pawns, keys, plans.mine];
    for (const { first, second, text } of [
      ...words,
      plans.theirs,
      ...moves.map(({ say }) => say),
    ]) {
      expect(first.length).toBeLessThanOrEqual(30);
      expect(second.length).toBeLessThanOrEqual(30);
      expect(text.length).toBeLessThanOrEqual(210);
      expect(text).toMatch(/^[^!]+[.?]$/);
    }
    for (const { why } of moves) {
      expect(why.length).toBeLessThanOrEqual(45);
      expect(why).not.toMatch(/[.!]$/);
    }
    // The map shows the first four moves after the start.
    for (const { move, path } of eachMove(lines, split(start))) {
      if (path.length - split(start).length > 4) continue;
      expect(move.short, path.join(" ")).toBeTruthy();
      expect(move.short!.length).toBeLessThanOrEqual(20);
    }
  });

  it("gives the player ideas for the end of every branch", async () => {
    const { start, lines } = await load(id);
    for (const { move, path } of eachMove(lines, split(start))) {
      expect(!!move.ahead, path.join(" ")).toBe(!move.next);
      if (!move.ahead) continue;
      const { text, arrows } = move.ahead;
      expect(text.length).toBeLessThanOrEqual(330);
      expect(text).toMatch(/^[^!']+\.$/);
      expect(arrows.length).toBeGreaterThan(0);
      const board = play(path);
      for (const { from } of arrows) {
        expect(board.get(from)?.color, `${path} ${from}`).toBe(side[0]);
      }
    }
  });

  it("shows its ideas on boards that can be reached", async () => {
    const course = await load(id);
    const { mainLine } = await loadOpeningLesson(id);
    const line = mainLine.moves.map(({ san }) => san);
    expect(course.mainLine.upTo).toBeLessThanOrEqual(12);
    play(split(course.pawns.moves));
    for (const { moves, marks } of ideasOf(course)) {
      play(moves ? split(moves) : line.slice(0, course.mainLine.upTo));
      expect(marks?.arrows ?? marks?.rings).toBeTruthy();
    }
  });
});
