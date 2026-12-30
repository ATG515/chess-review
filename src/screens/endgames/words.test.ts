import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { AnalysedPosition } from "@/core";
import { ENDGAME_TYPES, loadEndgames } from "@/lib/endgames";
import { evaluationAt } from "./evaluation";
import {
  describeEnd,
  describeMove,
  findHelp,
  goalText,
  invite,
  labelOf,
} from "./words";

const reading = (
  whiteWinChance: number,
  ...moves: string[]
): AnalysedPosition => ({
  lines: [{ moves, depth: 20, whiteWinChance, cp: 10 }],
});

const all = async () =>
  (await Promise.all(ENDGAME_TYPES.map(({ id }) => loadEndgames(id)))).flat();

describe("the words of an endgame", () => {
  it("numbers the moves from the player's first one", () => {
    expect(labelOf("white", 1, "Kd5")).toBe("1.Kd5");
    expect(labelOf("white", 2, "Kd7")).toBe("1…Kd7");
    expect(labelOf("black", 1, "Kd7")).toBe("1…Kd7");
    expect(labelOf("black", 2, "Kd5")).toBe("2.Kd5");
  });

  it("has a goal, an invitation and a hint for every position", async () => {
    for (const position of await all()) {
      expect(goalText(position)).not.toMatch(/undefined|null/);
      expect(invite(position).first).not.toBe("");
      const { lan } = new Chess(position.fen).move(position.line[0]);
      const readings = { [position.fen]: reading(50, lan) };
      const help = findHelp(position, position.fen, readings);
      expect(help?.hint.text).toBeTruthy();
    }
  });

  it("says who holds the draw after a mistake without a note", () => {
    const move = new Chess("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1").move("e4");
    const words = describeMove(move, { kind: "mistake" }, "win", {
      [move.before]: reading(90, "e1d2"),
      [move.after]: reading(50, "e8e7"),
    });
    expect(words).toEqual({
      first: "The win",
      second: "slips away.",
      text: "This was a win. Now Ke7 holds the draw.",
    });
  });

  it("shows another move when the best one goes round in circles", async () => {
    const [position] = await loadEndgames("rook");
    const fen = "8/8/8/4k3/8/8/8/K6R w - - 0 1";
    const lines = ["h1h2", "a1b2"].map((move, index) => ({
      moves: [move],
      depth: 20,
      whiteWinChance: 99 - index,
      cp: 900,
    }));
    const repeated = new Chess(fen).move("Rh2").after;
    const help = (earlier: string[]) =>
      findHelp(position, fen, { [fen]: { lines } }, earlier)?.move.san;
    expect(help([])).toBe("Rh2");
    expect(help([repeated])).toBe("Kb2");
  });

  it("says that the third time makes a draw", () => {
    const move = new Chess("8/8/8/4k3/8/8/8/K6R w - - 0 1").move("Rh2");
    expect(
      describeMove(move, { kind: "mistake", end: "repetition" }, "win", {}).text
    ).toMatch(/third time/);
  });

  it("doesn't suggest a move that lets a board come up a third time", async () => {
    const position = (await all()).find(({ id }) => id === "queen")!;
    const fen = "7k/8/8/8/8/8/3Q4/4K3 w - - 0 1";
    const lines = ["d2d3", "d2d4"].map(
      (move) => reading(99, move, "h8h7").lines[0]
    );
    const help = (earlier: string[]) =>
      findHelp({ ...position, notes: [] }, fen, { [fen]: { lines } }, earlier)
        ?.move.san;
    expect(help([])).toBe("Qd3");
    // After Qd3, the king can go to g8, where it has been twice.
    const twice = "6k1/8/8/8/8/3Q4/8/4K3 w - - 0 1";
    expect(help([twice])).toBe("Qd3");
    expect(help([twice, twice])).toBe("Qd4+");
  });

  it("names stalemate", () => {
    const move = new Chess("7k/8/6K1/8/8/8/8/5Q2 w - - 0 1").move("Qf7");
    expect(describeMove(move, { kind: "mistake" }, "win", {}).text).toMatch(
      /^That’s stalemate/
    );
  });

  it("falls back on plain words that are always true", () => {
    const move = new Chess("8/8/8/4k3/8/4K3/4P3/8 w - - 0 1").move("Kf3");
    expect(describeMove(move, { kind: "good" }, "win", {})).toEqual({
      first: "This move",
      second: "keeps the win.",
      text: "You’re still winning.",
    });
  });

  it("counts the moves at the end", () => {
    const end = { passed: true, how: "checkmate" } as const;
    expect(describeEnd(end, { goal: "win", side: "white" }, 1).text).toBe(
      "Checkmate, in 1 move."
    );
  });
});

describe("the Eval bar", () => {
  const start = "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1";

  it("stays where it was until the engine has read the board", () => {
    const { after } = new Chess(start).move("Kd2");
    const readings = { [start]: reading(90, "e1d2") };
    expect(evaluationAt([start, after], readings).whiteWinChance).toBe(90);
    expect(evaluationAt([start], {}).whiteWinChance).toBe(50);
  });

  it("is full after checkmate and even after stalemate", () => {
    const mate = new Chess("7k/8/6K1/8/8/8/8/R7 w - - 0 1").move("Ra8").after;
    const stalemate = new Chess("7k/8/6K1/8/8/8/8/5Q2 w - - 0 1").move("Qf7");
    expect(evaluationAt([mate], {}).whiteWinChance).toBe(100);
    expect(evaluationAt([stalemate.after], {}).whiteWinChance).toBe(50);
  });
});
