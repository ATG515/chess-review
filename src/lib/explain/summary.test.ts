import { describe, expect, it } from "vitest";
import sampleGame from "./fixtures/sampleGame.json";
import { type AboutGame, findTurningPoint, summariseGame } from "./summary";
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

  it("doesn't call anyone you in a game between other people", () => {
    const { story } = summariseGame({ ...game, userSide: null }, lost);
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
