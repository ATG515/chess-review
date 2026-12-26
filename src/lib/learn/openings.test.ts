import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  getSource,
  loadOpeningLesson,
  loadOpeningLines,
  OPENINGS,
  type Citation,
} from "./index";
import sources from "./sources.json";

/** The board after some moves. Throws if one of them isn't legal. */
function play(moves: string[], fen?: string): Chess {
  const chess = new Chess(fen);
  for (const move of moves) chess.move(move);
  return chess;
}

const split = (moves: string) => (moves ? moves.split(" ") : []);
const board = (chess: Chess) => chess.fen().split(" ").slice(0, 3).join(" ");

describe("the list of openings", () => {
  it("has 10 openings for each side", () => {
    expect(OPENINGS.filter((o) => o.side === "white")).toHaveLength(10);
    expect(OPENINGS.filter((o) => o.side === "black")).toHaveLength(10);
  });
});

describe("sources", () => {
  it("all have a web address, an author and a use", async () => {
    const lessons = await Promise.all(
      OPENINGS.map((o) => loadOpeningLesson(o.id))
    );
    const used = JSON.stringify(lessons);
    for (const id of Object.keys(sources)) {
      expect(getSource(id).url).toMatch(/^https:\/\//);
      expect(getSource(id).author).not.toBe("");
      expect(used).toContain(`"source":"${id}"`);
    }
  });
});

describe.each(OPENINGS)("$name", ({ id, name, side }) => {
  it("has a lesson in which every idea names its source", async () => {
    const lesson = await loadOpeningLesson(id);
    expect(lesson).toMatchObject({ id, name, side });
    const ideas = [
      lesson.goal,
      ...lesson.keySquares,
      ...lesson.plan,
      ...lesson.opponentPlan,
    ];
    const cited: Citation[][] = [
      ...ideas.map((idea) => idea.sources),
      lesson.setup.sources,
      lesson.mainLine.sources,
    ];
    for (const citations of cited) {
      expect(citations.length).toBeGreaterThan(0);
      for (const { source } of citations) getSource(source);
    }
    const different = new Set(cited.flat().map(({ source }) => source));
    expect(different.size).toBeGreaterThanOrEqual(2);
    for (const { text } of ideas) expect(text).toMatch(/^[^!]+\.$/);
    for (const { why } of lesson.mainLine.moves)
      expect(why).toMatch(/^[^!]+\.$/);
    for (const { square } of lesson.keySquares)
      expect(square).toMatch(/^[a-h][1-8]$/);
  });

  it("has a legal main line that starts among its positions", async () => {
    const lesson = await loadOpeningLesson(id);
    const { positions } = await loadOpeningLines(id);
    const line = lesson.mainLine.moves.map(({ san }) => san);
    const known = new Set(positions.map((p) => board(play(split(p.moves)))));
    for (let ply = 0; ply <= line.length; ply++)
      expect(known).toContain(board(play(line.slice(0, ply))));
  });

  it("has named variations and positions with legal moves only", async () => {
    const lines = await loadOpeningLines(id);
    expect(lines.id).toBe(id);
    expect(lines.named.length).toBeGreaterThan(0);
    for (const { moves } of lines.named) play(split(moves));
    for (const { moves, next, best } of lines.positions) {
      const legal = play(split(moves)).moves();
      for (const [san] of next) expect(legal).toContain(san);
      if (best) expect(legal).toContain(best);
    }
  });

  it("has mistakes and test positions with legal moves only", async () => {
    const lines = await loadOpeningLines(id);
    for (const mistake of lines.mistakes) {
      const before = split(mistake.moves);
      expect(play(before).turn()).toBe(mistake.by === "white" ? "w" : "b");
      expect(mistake.count).toBeLessThanOrEqual(mistake.outOf);
      play([...before, mistake.better]);
      play([...before, mistake.played, ...mistake.punishedBy]);
    }
    expect(lines.tests.length).toBeGreaterThanOrEqual(8);
    const seen = new Set(
      lines.positions.map((p) => board(play(split(p.moves))))
    );
    for (const { fen, best, line } of lines.tests) {
      expect(new Chess(fen).turn()).toBe(side === "white" ? "w" : "b");
      expect(line[0]).toBe(best);
      play(line, fen);
      expect(seen).not.toContain(board(new Chess(fen)));
    }
  });
});
