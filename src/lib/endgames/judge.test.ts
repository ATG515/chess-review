import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { loadEndgames } from "./endgames";
import { findFact, roomOf } from "./facts";
import { endByRules, reachedOnBoard } from "./goal";
import { findMoveNote, givesGoalAway } from "./judge";
import { ENDGAME_TYPES } from "./list";
import type { EndgamePosition } from "./types";

const all = async () =>
  (await Promise.all(ENDGAME_TYPES.map(({ id }) => loadEndgames(id)))).flat();

const fact = (fen: string, san: string) => {
  const found = findFact(new Chess(fen).move(san));
  return found && `${found.first} ${found.second}`;
};

describe("judging a move", () => {
  it("calls it a mistake only when the goal is gone", () => {
    expect(givesGoalAway("win", 96, 52)).toBe(true);
    // It costs a lot, and still wins.
    expect(givesGoalAway("win", 100, 82)).toBe(false);
    // Rook and bishop against rook: won, though the engine isn't sure.
    expect(givesGoalAway("win", 95, 63)).toBe(false);
    // The win was already gone.
    expect(givesGoalAway("win", 53, 50)).toBe(false);
    expect(givesGoalAway("draw", 50, 12)).toBe(true);
    expect(givesGoalAway("draw", 48, 38)).toBe(true);
    expect(givesGoalAway("draw", 60, 43)).toBe(false);
  });

  it("finds a note by the board, whatever the move numbers", async () => {
    const position = (await all())[0];
    const { fen, good } = position.notes[0];
    const later = [...fen.split(" ").slice(0, 4), "7", "31"].join(" ");
    expect(findMoveNote(position, later, good[0].san)).toEqual({
      kind: "good",
      note: good[0],
    });
    expect(findMoveNote(position, later, "O-O")).toBeUndefined();
  });
});

describe("reaching the goal", () => {
  it("passes at the end of every winning line, and not before", async () => {
    for (const position of await all()) {
      if (position.goal === "draw") continue;
      const chess = new Chess(position.fen);
      const own: string[] = [];
      let passedAt: number | undefined;
      position.line.forEach((san, index) => {
        chess.move(san);
        const isOwn = index % 2 === 0;
        if (isOwn) own.push(san);
        const isPassed =
          endByRules(chess, position)?.passed ||
          (isOwn && !!reachedOnBoard(chess, position, own));
        if (isPassed) passedAt ??= own.length;
      });
      expect([position.id, passedAt]).toEqual([
        position.id,
        position.movesToGoal,
      ]);
    }
  });

  const promotion: Pick<EndgamePosition, "side" | "goal" | "passAt"> = {
    side: "white",
    goal: "win",
    passAt: "promotion",
  };

  it("doesn't count a queen that can be taken", () => {
    const taken = new Chess("8/P1k5/8/8/8/8/8/K7 w - - 0 1");
    const safe = new Chess("8/P7/2k5/8/8/8/8/K7 w - - 0 1");
    taken.move("a8=Q");
    safe.move("a8=Q+");
    expect(reachedOnBoard(safe, promotion, ["a8=Q+"])).toBe("promotion");
    const next = new Chess("8/Pk6/8/8/8/8/8/K7 w - - 0 1");
    next.move("a8=Q+");
    expect(reachedOnBoard(next, promotion, ["a8=Q+"])).toBeUndefined();
  });

  it("knows who is mated, and that a draw doesn't win", () => {
    const mate = new Chess("7k/8/6K1/8/8/8/8/R7 w - - 0 1");
    mate.move("Ra8#");
    expect(endByRules(mate, { side: "white", goal: "win" })?.passed).toBe(true);
    expect(endByRules(mate, { side: "black", goal: "draw" })?.passed).toBe(
      false
    );
    const stalemate = new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
    expect(endByRules(stalemate, { side: "white", goal: "win" })).toEqual({
      passed: false,
      how: "stalemate",
    });
    expect(endByRules(stalemate, { side: "black", goal: "draw" })?.passed).toBe(
      true
    );
  });
});

describe("facts about a good move", () => {
  it("counts the squares of a lone king", () => {
    expect(roomOf("7k/8/8/8/8/8/6R1/K7 b - - 0 1", "b")).toBe(5);
  });

  it("names what a pawn, a check or a king's step does", () => {
    expect(fact("8/8/1P6/8/8/8/k7/6K1 w - - 0 1", "b7")).toBe(
      "The pawn is one step away."
    );
    expect(fact("8/8/8/8/8/6Q1/p7/1k4K1 w - - 0 1", "Qb3+")).toBe(
      "Check, and the pawn has to wait."
    );
    expect(fact("8/8/8/8/8/2k5/p7/3N2K1 w - - 0 1", "Nxc3")).toBeUndefined();
    expect(fact("8/8/8/4k3/8/8/8/K6R w - - 0 1", "Kb2")).toBe(
      "Your king comes to help."
    );
    expect(fact("6k1/8/8/8/3p4/8/8/3B2K1 w - - 0 1", "Be2")).toBeUndefined();
  });

  it("names what can be read from the board", () => {
    expect(fact("8/8/8/4k3/8/4K3/4P3/8 w - - 0 1", "Kf3")).toBeUndefined();
    expect(fact("8/3k4/8/8/4K3/8/4P3/8 w - - 0 1", "Kd5")).toBe(
      "You took the opposition."
    );
    expect(fact("7k/8/8/8/8/K7/8/R7 w - - 0 1", "Rg1")).toBe(
      "The box gets smaller."
    );
    expect(fact("6k1/8/8/P7/8/5p2/8/6KR w - - 0 1", "Rh5")).toBe(
      "The king is cut off."
    );
    expect(fact("6k1/8/8/P7/8/5p2/7R/6K1 w - - 0 1", "Ra2")).toBe(
      "The rook goes behind the pawn."
    );
    expect(fact("8/8/8/7p/8/2K5/8/k7 w - - 0 1", "Kd3")).toBe(
      "Your king is in the square."
    );
  });
});
