import { describe, expect, it } from "vitest";
import { loadOpeningLines } from "@/lib/learn";
import {
  commonMoves,
  positionFinder,
  replayMoves,
  shareOf,
  splitMoves,
} from "./course";
import { explainOffLine, reasonFor } from "./offLine";

const lines = await loadOpeningLines("italian");
const find = positionFinder(lines);
const boards = (moves: string) => replayMoves(splitMoves(moves));
const BC5 = boards("e4 e5 Nf3 Nc6 Bc4 Bc5").fens.at(-1)!;

describe("moves beside the course", () => {
  it("lists sound moves that many players choose, with a reason", () => {
    const common = commonMoves(find, lines, BC5, true);
    expect(common).toContain("O-O");
    expect(shareOf(find, BC5, "O-O")).toBeGreaterThan(14);
    for (const san of common) {
      expect(reasonFor(BC5, san, "white")).toMatch(/^[A-Z].*[^.]$/);
    }
  });

  it("knows a position by its board, not by the way to it", () => {
    const other = boards("e4 e5 Bc4 Nc6 Nf3 Bc5").fens.at(-1)!;
    expect(find(other)).toBe(find(BC5));
  });
});

describe("a move that leaves the course", () => {
  it("says what it costs and how it is answered", () => {
    const { fens, moves } = boards("e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 h3");
    const index = moves.length - 1;
    const lineFrom = (line: string, whiteWinChance: number, cp: number) => ({
      lines: [{ moves: [line], depth: 12, whiteWinChance, cp }],
    });
    const words = explainOffLine(
      { fens: [fens[index], fens[index + 1]], uci: moves[index].uci, index },
      {
        before: lineFrom("d2d3", 54, 40),
        after: lineFrom("f6e4", 38, -120),
        quality: "mistake",
      },
      "white"
    );
    expect(words.isMistake).toBe(true);
    expect(words.say.second).toBe("costs you.");
    expect(words.choices[0]).toMatchObject({
      san: "Nxe4",
      label: "5…Nxe4",
      tag: "Best",
    });
  });
});
