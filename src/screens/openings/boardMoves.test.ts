import { describe, expect, it } from "vitest";
import {
  type BoardAction,
  type BoardMoves,
  isOff,
  moveBoard,
  shownMoves,
  shownPly,
} from "./boardMoves";

const START: BoardMoves = { line: ["e4", "e5", "Nf3"], ply: 3 };
const after = (...actions: BoardAction[]) => actions.reduce(moveBoard, START);
const play = (san: string, known = true): BoardAction => ({
  type: "play",
  san,
  known,
});

describe("the moves on the learning board", () => {
  it("makes the line longer with moves from the course", () => {
    expect(after(play("Nc6"))).toEqual({
      line: ["e4", "e5", "Nf3", "Nc6"],
      ply: 4,
    });
  });

  it("goes along the line when its next move is played", () => {
    const state = after({ type: "step", ply: 1 }, play("e5"));
    expect(state.line).toHaveLength(3);
    expect(state.ply).toBe(2);
  });

  it("takes another way, and keeps the line for coming back", () => {
    const off = after(play("a6", false), play("Nxe5", false));
    expect(isOff(off)).toBe(true);
    expect(shownMoves(off)).toEqual(["e4", "e5", "Nf3", "a6", "Nxe5"]);
    expect(shownPly(off)).toBe(5);

    const back = moveBoard(off, { type: "back" });
    expect(isOff(back)).toBe(false);
    expect(shownPly(back)).toBe(3);
    expect(back.off?.sans).toEqual(["a6", "Nxe5"]);
    expect(shownPly(moveBoard(back, { type: "stepOff", step: 1 }))).toBe(4);
  });

  it("steps from the other way back onto the line", () => {
    const off = after({ type: "step", ply: 2 }, play("a3", false));
    expect(shownPly(moveBoard(off, { type: "step", ply: 1 }))).toBe(1);
    expect(isOff(moveBoard(off, { type: "step", ply: 1 }))).toBe(false);
  });

  it("forgets the other way", () => {
    expect(after(play("a6", false), { type: "forget" })).toEqual({
      ...START,
      off: undefined,
    });
  });
});
