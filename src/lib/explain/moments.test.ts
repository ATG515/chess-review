import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { explainLine } from ".";
import sampleGame from "./fixtures/sampleGame.json";
import { findKeyMoments } from "./moments";
import type { AboutGame } from "./summary";
import type { GameToExplain } from "./types";

const game = sampleGame as unknown as GameToExplain;
const about: AboutGame = {
  winner: "black",
  ending: "checkmate",
  timeControl: "600",
};
const moments = findKeyMoments(game, about);
/** 19. Qg3, the mistake that lost the rook. */
const QG3 = 37;

const bestAt = (ply: number) =>
  new Chess(game.fens[ply - 1]).move(
    game.analysis.positions[ply - 1].lines[0].moves[0]
  ).san;

describe("the key moments of a game", () => {
  it("has the player's own mistakes and finds, in the order played", () => {
    const plies = moments.map(({ ply }) => ply);
    expect(plies).toEqual([...plies].sort((a, b) => a - b));
    expect(new Set(plies).size).toBe(plies.length);
    for (const { ply, kind, quality } of moments) {
      expect(game.analysis.moves[ply - 1].side).toBe(game.userSide);
      expect(["brilliant", "great"].includes(quality)).toBe(kind === "find");
    }
    expect(new Set(moments.map(({ kind }) => kind)).size).toBe(2);
  });

  it("explains what was missed, what was better and what to learn", () => {
    const moment = moments.find(({ ply }) => ply === QG3)!;
    expect(moment.title).toBe("You left your rook unguarded.");
    expect(moment.happened).toMatch(
      /^Black answered with Qxa1\+, the best move\. Black wins a rook\./
    );
    expect(moment.happened).toContain(
      "You went from well ahead to well behind."
    );
    expect(moment.better).toEqual({
      move: bestAt(QG3),
      text: explainLine(game, QG3, 0).text,
    });
    expect(moment.lesson).toBe(
      "Before you move a piece, see what it was protecting."
    );
  });

  it("always has something to say, for either side or for nobody", () => {
    for (const userSide of ["white", "black", null] as const) {
      const found = findKeyMoments({ ...game, userSide }, about);
      expect(found.length).toBeGreaterThan(0);
      for (const { kind, title, happened, better, lesson } of found) {
        const text = [title, happened, better?.text, lesson]
          .filter((part) => part !== undefined)
          .join(" ");
        expect(text).not.toMatch(/undefined|NaN| {2}/);
        expect(happened && lesson).toBeTruthy();
        if (kind === "find") expect(better).toBeUndefined();
        if (!userSide) expect(`${title} ${happened}`).not.toMatch(/\byou/i);
      }
    }
  });

  it("notices a mistake that was played in a hurry", () => {
    const clocks = game.uciMoves.map((_, i) => 599 - Math.floor(i / 2));
    const hurried = findKeyMoments(game, { ...about, clocks });
    expect(hurried.find(({ ply }) => ply === QG3)?.lesson).toContain(
      "You spent about a second on this move"
    );
  });
});
