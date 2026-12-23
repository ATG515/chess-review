import { describe, expect, it } from "vitest";
import type { MoveQuality } from "@/core";
import sampleGame from "./fixtures/sampleGame.json";
import { reviewStage } from "./stages";
import type { GameToExplain } from "./types";

const game = sampleGame as unknown as GameToExplain;
const plies = game.uciMoves.length;

/** The same game, with every move of the player's judged the same. */
const playedAs = (quality: MoveQuality): GameToExplain => ({
  ...game,
  analysis: {
    ...game.analysis,
    moves: game.analysis.moves.map((move) => ({ ...move, quality })),
  },
});

describe("a stage of the game", () => {
  it("judges it by the player's own moves", () => {
    const verdict = (quality: MoveQuality) =>
      reviewStage(playedAs(quality), 21, plies).verdict;
    expect(verdict("best")).toBe("perfect");
    expect(verdict("good")).toBe("well");
    expect(verdict("mistake")).toBe("slips");
    expect(verdict("blunder")).toBe("costly");
  });

  it("names a costly move only from that stage", () => {
    const { text } = reviewStage(game, 21, plies);
    const [, number, dots] = /costliest move was (\d+)(\.|…) /.exec(text)!;
    expect(Number(number)).toBeGreaterThan(10);
    expect(dots).toBe(game.userSide === "white" ? "." : "…");
  });

  it("says where the game left known moves", () => {
    expect(reviewStage(playedAs("book"), 1, 20).text).toMatch(
      /^The moves followed known openings up to move 10\. You came out of it /
    );
  });

  it("gives no verdict when the user didn't play", () => {
    const review = reviewStage({ ...game, userSide: null }, 21, plies);
    expect(review.verdict).toBeUndefined();
    expect(review.text).toMatch(/^White /);
    expect(review.text).not.toMatch(/you/i);
  });
});
