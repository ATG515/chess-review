import { describe, expect, it } from "vitest";
import sampleGame from "./fixtures/sampleGame.json";
import {
  type AboutGame,
  costlyMoves,
  findTurningPoint,
  summariseGame,
} from "./summary";
import type { GameToExplain } from "./types";

const game = sampleGame as unknown as GameToExplain;
const user = game.userSide!;
const opponent = user === "white" ? "black" : "white";
const plies = game.uciMoves.length;
const lost: AboutGame = {
  winner: opponent,
  ending: "resignation",
  timeControl: "600",
};

describe("the summary of a game", () => {
  it("says how it ended", () => {
    expect(summariseGame(game, lost).story).toMatch(
      /(White|Black) won by resignation on move \d+\.$/
    );
    const won = summariseGame(game, { ...lost, winner: user, ending: "time" });
    expect(won.story).toMatch(/You won on time on move \d+\.$/);
    const drawn = summariseGame(game, {
      ...lost,
      winner: "draw",
      ending: "agreement",
    });
    expect(drawn.story).toMatch(/The game was drawn by agreement on move/);
  });

  it("leaves the ending out when there is no result", () => {
    const { headline, story } = summariseGame(game, {
      ...lost,
      winner: null,
      ending: "unknown",
    });
    expect(headline).toEqual({ first: "How the game went" });
    expect(story).not.toMatch(/won|drawn/);
  });

  it("points each lesson at one of the player's costly moves", () => {
    const { lessons } = summariseGame(game, lost);
    const costly = costlyMoves(game, lost).map(({ ply }) => ply);
    expect(costly.length).toBeGreaterThan(0);
    expect(lessons.length).toBeGreaterThan(0);
    expect(lessons.length).toBeLessThanOrEqual(2);
    for (const { ply, text } of lessons) {
      expect(costly).toContain(ply);
      expect(text).not.toMatch(/undefined|NaN/);
    }
  });

  it("notices moves played in a hurry", () => {
    const about = {
      ...lost,
      // One second for every move.
      clocks: game.uciMoves.map((_, i) => 599 - Math.floor(i / 2)),
    };
    const costly = costlyMoves(game, about);
    expect(costly.every(({ spent }) => spent === 1)).toBe(true);
    if (costly.length > 1) {
      expect(
        summariseGame(game, about).lessons.map(({ title }) => title)
      ).toContain("Slow down when it matters");
    }
  });

  it("has no lessons for a game between other people", () => {
    const { lessons, story } = summariseGame({ ...game, userSide: null }, lost);
    expect(lessons).toEqual([]);
    expect(story).not.toMatch(/\byou\b/i);
  });

  it("only calls a costly move of the side that lost the turning point", () => {
    for (const winner of ["white", "black"] as const) {
      const ply = findTurningPoint(game, { ...lost, winner });
      if (!ply) continue;
      expect(ply).toBeLessThanOrEqual(plies);
      expect(game.analysis.moves[ply - 1].side).not.toBe(winner);
    }
    expect(findTurningPoint(game, { ...lost, winner: "draw" })).toBeUndefined();
  });
});
