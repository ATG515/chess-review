import { describe, expect, it } from "vitest";
import type { GameId, GameRecord } from "@/core";
import type { GameMeasures } from "@/lib/stats";
import type { GameChecksState } from "../game-checks";
import { describeHome } from "./describeHome";

const NOW = new Date("2026-12-22T12:00:00");
const DONE: GameChecksState = {
  phase: "done",
  collected: 0,
  toCheck: 0,
  checked: 0,
};

const createGame = (
  index: number,
  change: Partial<GameRecord> = {}
): GameRecord => ({
  id: `chesscom:${index}`,
  source: "chesscom",
  userSide: "white",
  white: { name: "Player", ratingAfter: 1000 + index },
  black: { name: `Opponent ${index}`, rating: 990 },
  winner: index % 2 ? "white" : "black",
  ending: "resignation",
  endedAt: new Date(NOW.getTime() - (50 - index) * 3_600_000).toISOString(),
  timeClass: "rapid",
  timeControl: "600",
  rated: true,
  moves: Array<string>(60).fill("e4"),
  finalFen: "",
  pgn: "",
  ...change,
});

const measure = (
  gameId: GameId,
  change: Partial<GameMeasures> = {}
): GameMeasures => ({
  gameId,
  preset: "quick",
  version: 1,
  accuracy: 80,
  opponentAccuracy: 70,
  highestWinChance: 90,
  lowestWinChance: 45,
  afterMove10: "level",
  intoEndgame: "better",
  movesByStage: { opening: 10, middlegame: 15, endgame: 5 },
  blunders: [],
  moves: [],
  ...change,
});

const describeWith = (
  count: number,
  {
    checked = count,
    checks = DONE,
    wasReading = false,
    change = {},
    measured = {},
  }: {
    checked?: number;
    checks?: GameChecksState;
    wasReading?: boolean;
    change?: Partial<GameRecord>;
    measured?: Partial<GameMeasures>;
  } = {}
) => {
  const games = Array.from({ length: count }, (_, i) => createGame(i, change));
  return describeHome({
    username: "Player",
    site: "chesscom",
    games,
    measures: new Map(
      games.slice(0, checked).map(({ id }) => [id, measure(id, measured)])
    ),
    checks,
    wasReading,
    now: NOW,
  });
};

const checking = (checked: number, toCheck: number): GameChecksState => ({
  phase: "checking",
  collected: toCheck,
  toCheck,
  checked,
});

describe("describeHome", () => {
  it("counts the games being read, even when some patterns are known", () => {
    const view = describeWith(37, { checked: 24, checks: checking(24, 37) });
    expect(view).toMatchObject({
      kind: "reading",
      headline: { title: "Welcome, Player." },
      card: { done: 24, total: 37, caption: "of 37 games" },
    });
    expect(view.recent.games).toHaveLength(4);
  });

  it("says how many games are found before it knows the total", () => {
    const view = describeWith(0, {
      checks: { ...DONE, phase: "collecting", collected: 1 },
    });
    expect(view).toMatchObject({
      kind: "reading",
      card: { done: 1, caption: "game found" },
    });
  });

  it("keeps the patterns on screen while a few new games are checked", () => {
    const view = describeWith(22, { checked: 20, checks: checking(20, 22) });
    expect(view.kind).toBe("patterns");
  });

  it("doesn't show the patterns before a big check is finished", () => {
    const almost = { checked: 35, wasReading: true };
    expect(describeWith(37, { ...almost, checks: checking(35, 37) }).kind).toBe(
      "reading"
    );
    expect(describeWith(37, almost).kind).toBe("patterns");
  });

  it("asks for more games when there are fewer than ten", () => {
    expect(describeWith(3)).toMatchObject({
      kind: "too-few",
      headline: { title: "Three games in.", accent: "A good start." },
      card: {
        headline: "Play 7 more rapid games to see your patterns.",
        action: { href: "/games/chesscom%3A2" },
      },
    });
    expect(describeWith(9)).toMatchObject({
      card: { headline: "Play 1 more rapid game to see your patterns." },
    });
  });

  it("explains itself when nothing answers", () => {
    const retryAt = new Date("2026-12-22T12:05:00").getTime();
    const checks: GameChecksState = {
      ...DONE,
      phase: "not-answering",
      retryAt,
    };
    expect(describeWith(0, { checks })).toMatchObject({
      kind: "stopped",
      title: "Chess.com isn’t answering.",
      retryAt,
    });
    // What is already known stays on screen.
    expect(describeWith(20, { checks }).kind).toBe("patterns");
  });

  it("doesn't wait forever for games that can't be checked", () => {
    expect(describeWith(20, { checked: 3 }).kind).toBe("stopped");
  });

  it("puts the patterns into words", () => {
    const view = describeWith(20);
    if (view.kind !== "patterns") throw new Error(view.kind);
    expect(view.headline.accent).toBe("Now keep them.");
    expect(view.last).toMatchObject({
      title: "Your last 20 rapid games",
      headline: "You lost 10 games you were winning.",
      action: undefined,
    });
    expect(view.flow.shortHeadline).toBe(
      "The middlegame costs you none of 20 good starts."
    );
    expect(view.stages.some(({ isWeakest }) => isWeakest)).toBe(false);
    expect(view.recent.games[0].stages?.intoEndgame.label).toBe("Better");
  });

  it("says that wins slipped when some were drawn", () => {
    const view = describeWith(12, { change: { winner: "draw" } });
    if (view.kind !== "patterns") throw new Error(view.kind);
    expect(view.last.headline).toBe("You let 12 wins slip.");
  });

  it("shows up to three ratings, and says when one has no games", () => {
    const view = describeHome({
      username: "Player",
      site: "lichess",
      profileRatings: {
        bullet: { rating: 504, lastPlayedAt: "2024-07-11T10:00:00Z" },
        classical: { rating: 1500 },
        daily: { rating: 900 },
      },
      games: [createGame(1), createGame(2)],
      measures: new Map(),
      checks: DONE,
      wasReading: false,
      now: NOW,
    });
    expect(view.ratings.map(({ label }) => label)).toEqual([
      "Rapid",
      "Bullet",
      "Classical",
    ]);
    expect(view.ratings[0]).toMatchObject({ rating: 1002, games: "2 games" });
    expect(view.ratings[1].empty?.title).toBe(
      "No bullet games since July 2024"
    );
  });
});
