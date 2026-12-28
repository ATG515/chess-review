import { describe, expect, it } from "vitest";
import { loadOpeningLines } from "@/lib/learn";
import { positionFinder, replayMoves, splitMoves } from "./course";
import { evaluationAt } from "./evaluationAt";

const find = positionFinder(await loadOpeningLines("italian"));
const italian = replayMoves(splitMoves("e4 e5 Nf3 Nc6 Bc4")).fens;
const { fens } = replayMoves(splitMoves("e4 e5 Nf3 Nc6 Bc4 a5 Ba6 Rxa6"));
const last = fens.at(-1)!;

describe("who is ahead on the learning board", () => {
  it("knows the boards of the course without the engine", () => {
    const { score, whiteWinChance } = evaluationAt(italian, find, {});
    expect(score.cp).toBe(find(italian.at(-1)!)!.cp);
    expect(whiteWinChance).toBeGreaterThan(45);
    expect(whiteWinChance).toBeLessThan(60);
  });

  it("keeps the score of the board before until the engine has read it", () => {
    expect(find(last)).toBeUndefined();
    const before = evaluationAt(fens.slice(0, -1), find, {});
    expect(evaluationAt(fens, find, {})).toEqual(before);

    const read = evaluationAt(fens, find, { [last]: { cp: -300 } });
    expect(read.score).toEqual({ cp: -300 });
    expect(read.whiteWinChance).toBeLessThan(30);
  });

  it("shows a mate", () => {
    const read = evaluationAt(fens, find, { [last]: { mate: -2 } });
    expect(read).toEqual({ score: { mate: -2 }, whiteWinChance: 0 });
  });
});
