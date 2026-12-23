import { describe, expect, it } from "vitest";
import type { GameRecord } from "@/core";
import type { Finding, MoveInGame } from "@/lib/stats";
import {
  describeConditions,
  describeFinding,
  describeForm,
} from "./describeInsights";

const game = {
  id: "chesscom:7",
  userSide: "black",
  white: { name: "Anna" },
  black: { name: "Player" },
} as Partial<GameRecord> as GameRecord;

const example = {
  game,
  ply: 2,
  moveNumber: 1,
  fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
  move: "h5",
  bestMove: "e7e5",
} as MoveInGame;

describe("describeFinding", () => {
  it("shows the better move and links to the one played", () => {
    expect(
      describeFinding({ kind: "missed-chances", count: 20, of: 54, example })
    ).toMatchObject({
      countLabel: "of 54 chances missed",
      example: {
        side: "black",
        played: "h5",
        better: { move: "e5", from: "e7", to: "e5" },
        source: "Against Anna, move 1",
        href: "/games/chesscom%3A7?move=2",
      },
    });
  });

  it("leaves out an example without a usable better move", () => {
    const broken = { ...example, bestMove: "a1a8" };
    expect(
      describeFinding({
        kind: "while-ahead",
        count: 6,
        of: 10,
        example: broken,
      }).example
    ).toBeUndefined();
  });

  it.each([
    [1.7, "Your rook moves go wrong 1.7 times as often as the rest."],
    [2.18, "Your rook moves go wrong twice as often as the rest."],
    [3.2, "Your rook moves go wrong 3 times as often as the rest."],
  ])("puts a rate of %s into words", (rate, title) => {
    const finding: Finding = {
      kind: "piece",
      piece: "rook",
      count: 15,
      of: 58,
      rate,
      otherRate: 1,
    };
    expect(describeFinding(finding).title).toBe(title);
  });
});

describe("describeForm", () => {
  const describeTrend = (
    now: { accuracy: number; blunders: number },
    before: { accuracy: number; blunders: number }
  ) => describeForm({ games: [], trend: { now, before } }, new Map());

  it("says whether the player got better", () => {
    expect(
      describeTrend(
        { accuracy: 79, blunders: 1.5 },
        { accuracy: 76, blunders: 2.3 }
      )
    ).toMatchObject({
      headline: "You blunder less than you did.",
      body: "1.5 blunders a game in your last 10, and 2.3 in the 10 before.",
    });
    expect(
      describeTrend(
        { accuracy: 74, blunders: 2 },
        { accuracy: 78, blunders: 2 }
      ).headline
    ).toBe("You play less accurately than you did.");
    expect(
      describeTrend(
        { accuracy: 78, blunders: 2 },
        { accuracy: 77, blunders: 2 }
      ).headline
    ).toBe("You play about as well as you did.");
  });

  it("names each game", () => {
    const { games, averages } = describeForm(
      { games: [{ id: game.id, accuracy: 82.6, outcome: "loss" }] },
      new Map([[game.id, game]])
    );
    expect(games[0].label).toBe("83%, lost against Anna");
    expect(averages).toBeUndefined();
  });
});

describe("describeConditions", () => {
  const colour = {
    id: "colour",
    first: { won: 7, games: 15 },
    second: { won: 8, games: 16 },
  } as const;

  it("is about the clearest difference", () => {
    const view = describeConditions([
      colour,
      {
        id: "time-of-day",
        first: { won: 9, games: 14 },
        second: { won: 6, games: 17 },
      },
    ]);
    expect(view?.headline).toBe("You win more before 9 pm.");
    expect(view?.pairs.map(({ isClear }) => isClear)).toEqual([false, true]);
  });

  it("says so when there is none, and is left out without games", () => {
    expect(describeConditions([colour])?.headline).toBe(
      "You win about as often in any setting."
    );
    expect(describeConditions([])).toBeUndefined();
  });
});
