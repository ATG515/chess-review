import { describe, expect, it } from "vitest";
import type { GameId, GameRecord, PlayerProfile } from "@/core";
import type { LinkedAccount } from "@/lib/progress";
import type { GameMeasures } from "@/lib/stats";
import type { GameChecksState } from "../game-checks";
import type { Period } from "../period";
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

const link = (
  site: LinkedAccount["site"],
  username: string,
  ratings: PlayerProfile["ratings"]
): LinkedAccount => ({
  site,
  username,
  profile: { site, username, ratings },
});

const describeWith = (
  count: number,
  {
    checked = count,
    checks = DONE,
    change = {},
    measured = {},
    period,
  }: {
    checked?: number;
    checks?: GameChecksState;
    change?: Partial<GameRecord>;
    measured?: Partial<GameMeasures>;
    period?: Period;
  } = {}
) => {
  const games = Array.from({ length: count }, (_, i) => createGame(i, change));
  return describeHome({
    accounts: [{ site: "chesscom", username: "Player" }],
    games,
    measures: new Map(
      games.slice(0, checked).map(({ id }) => [id, measure(id, measured)])
    ),
    checks,
    period,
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
  it("follows the kind of games that the player picked", () => {
    const games = [
      ...Array.from({ length: 20 }, (_, i) => createGame(i)),
      ...Array.from({ length: 12 }, (_, i) =>
        createGame(100 + i, { timeClass: "bullet" })
      ),
      createGame(200, { timeClass: "blitz" }),
      createGame(201, { timeClass: "daily" }),
    ];
    const describeKind = (
      timeClass: GameRecord["timeClass"] | null,
      checks = DONE,
      checked = games
    ) =>
      describeHome({
        accounts: [{ site: "chesscom", username: "Player" }],
        games,
        measures: new Map(checked.map(({ id }) => [id, measure(id)])),
        checks,
        timeClass,
        now: NOW,
      });

    expect(describeKind(null)).toMatchObject({
      kind: "patterns",
      kinds: {
        value: "rapid",
        items: [{ label: "Rapid" }, { label: "Blitz" }, { label: "Bullet" }],
      },
      coverage: expect.stringContaining("20 rapid games"),
    });
    expect(describeKind("bullet")).toMatchObject({
      kind: "patterns",
      mainRating: "bullet",
      kinds: { value: "bullet" },
      last: { title: expect.stringContaining("bullet") },
      coverage: expect.stringContaining("12 bullet games"),
    });
    // Only rapid was checked so far.
    expect(
      describeKind("bullet", checking(0, 12), games.slice(0, 20))
    ).toMatchObject({
      kind: "reading",
      card: { title: "Reading your bullet games" },
      kinds: { value: "bullet" },
    });
    expect(describeKind("blitz").kind).toBe("too-few");
  });

  it("offers a kind without games in the period, and says so", () => {
    const view = describeHome({
      accounts: [{ site: "chesscom", username: "Player" }],
      games: Array.from({ length: 20 }, (_, i) => createGame(i)),
      measures: new Map(),
      checks: DONE,
      timeClass: "bullet",
      period: "year",
      now: NOW,
    });
    expect(view).toMatchObject({
      kind: "too-few",
      card: { games: 0, action: { label: "Look further back" } },
      kinds: {
        value: "bullet",
        items: [{ label: "Rapid" }, { label: "Blitz" }, { label: "Bullet" }],
        note: "You have no bullet games in the last year.",
      },
    });
  });

  it("counts the games being read, even when some patterns are known", () => {
    const view = describeWith(37, { checked: 24, checks: checking(24, 37) });
    expect(view).toMatchObject({
      kind: "reading",
      headline: { title: "Welcome, Player." },
      card: { done: 24, total: 37, caption: "of 37 games" },
    });
  });

  it("carries on counting right after a refresh", () => {
    const view = describeWith(37, {
      checked: 24,
      checks: { ...DONE, phase: "idle" },
    });
    expect(view).toMatchObject({ card: { done: 24, total: 37 } });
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
    const half = { checked: 41, checks: checking(41, 219) };
    expect(describeWith(219, half).kind).toBe("reading");
    // Also right after opening the app, before anything runs.
    expect(
      describeWith(219, { ...half, checks: { ...DONE, phase: "idle" } }).kind
    ).toBe("reading");
    // Nor just before the end.
    expect(
      describeWith(37, {
        checked: 35,
        checks: { ...checking(35, 37), queued: 37 },
      }).kind
    ).toBe("reading");
    expect(
      describeWith(30, { checks: { ...DONE, phase: "collecting" } }).kind
    ).toBe("reading");
    expect(describeWith(219, { checked: 41 }).kind).toBe("patterns");
  });

  it("shows the first 100 games while the rest are checked", () => {
    const running = (checked: number, size?: number): GameChecksState => ({
      ...checking(checked, 500),
      queued: 500,
      batch: size
        ? {
            size,
            measures: new Map(
              Array.from({ length: size }, (_, i): [GameId, GameMeasures] => [
                `chesscom:${i}`,
                measure(`chesscom:${i}`),
              ])
            ),
          }
        : undefined,
    });
    expect(
      describeWith(600, { checked: 99, checks: running(99) })
    ).toMatchObject({
      kind: "reading",
      kinds: { note: expect.stringContaining("once the first 100") },
    });

    const at = (checked: number, size: number) => {
      const view = describeWith(600, {
        checked,
        checks: running(checked, size),
      });
      if (view.kind !== "patterns") throw new Error(view.kind);
      return view;
    };
    const first = at(100, 100);
    expect(first.coverage).toBe("From 100 of your 500 newest rapid games.");
    expect(first.more).toMatchObject({ checked: 100, toCheck: 500 });
    // Only the count goes on until there are 100 more.
    expect({ ...at(170, 100), more: undefined }).toEqual({
      ...first,
      more: undefined,
    });
    expect(at(200, 200).coverage).toContain("From 200 of");
    expect(describeWith(600)).toMatchObject({ more: undefined });
  });

  it("shows the same games right after a refresh", () => {
    const view = describeWith(600, {
      checked: 170,
      checks: { ...DONE, phase: "idle" },
    });
    expect(view).toMatchObject({
      kind: "patterns",
      coverage: "From 100 of your 500 newest rapid games.",
      more: { checked: 70, toCheck: 500 },
    });
  });

  it("offers a game to review while the rest are checked", () => {
    const view = describeWith(219, { checked: 41, checks: checking(41, 219) });
    if (view.kind !== "reading") throw new Error(view.kind);
    expect(view.card.action).toEqual({ label: "Review games", href: "/games" });
    expect(view.recent).toHaveLength(5);
    expect(view.recent[0].id).toBe("chesscom:218");
    // Nothing to open yet.
    const empty = describeWith(0, { checks: { ...DONE, phase: "idle" } });
    expect(empty).toMatchObject({ kind: "reading", recent: [] });
  });

  it("says which games the patterns are from", () => {
    const cover = (...args: Parameters<typeof describeWith>) => {
      const view = describeWith(...args);
      return view.kind === "patterns" ? view.coverage : undefined;
    };
    expect(cover(20)).toBe("From your 20 rapid games, since December 2026.");
    expect(cover(60, { checked: 40 })).toBe("From 40 of your 60 rapid games.");
    expect(cover(600, { checked: 40 })).toBe(
      "From 40 of your 500 newest rapid games."
    );
    expect(cover(600)).toBe(
      "From your newest 500 rapid games, since December 2026."
    );
  });

  it("names the period the player chose, and offers a longer one", () => {
    const describeIn = (count: number) =>
      describeWith(count, { period: "3-months" });
    expect(describeIn(20)).toMatchObject({
      coverage: "From your 20 rapid games in the last 3 months.",
    });
    expect(describeIn(3)).toMatchObject({
      card: { action: { label: "Look further back", href: "/settings" } },
    });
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
  });

  it("says that wins slipped when some were drawn", () => {
    const view = describeWith(12, { change: { winner: "draw" } });
    if (view.kind !== "patterns") throw new Error(view.kind);
    expect(view.last.headline).toBe("You let 12 wins slip.");
  });

  it("shows up to three ratings, and says when one has no games", () => {
    const view = describeHome({
      accounts: [
        link("lichess", "Player", {
          bullet: { rating: 504, lastPlayedAt: "2024-07-11T10:00:00Z" },
          classical: { rating: 1500 },
          daily: { rating: 900 },
        }),
      ],
      games: [createGame(1), createGame(2)],
      measures: new Map(),
      checks: DONE,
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

  it("keeps the ratings of several accounts apart", () => {
    const accounts = [
      link("chesscom", "Ann", { rapid: { rating: 900 } }),
      link("lichess", "ann", {
        blitz: { rating: 1400 },
        rapid: { rating: 1500 },
      }),
    ];
    const view = describeHome({
      accounts,
      games: Array.from({ length: 12 }, (_, i) =>
        createGame(i, {
          account: accounts[i % 2],
          white: { name: "Ann", ratingAfter: i % 2 ? 1500 + i : 900 + i },
        })
      ),
      measures: new Map(
        Array.from({ length: 12 }, (_, i) => {
          const id: GameId = `chesscom:${i}`;
          return [id, measure(id)];
        })
      ),
      checks: DONE,
      now: NOW,
    });

    // The patterns are about the games of both.
    if (view.kind !== "patterns") throw new Error(view.kind);
    expect(view.last.title).toBe("Your last 12 rapid games");
    // One game is worth 2 points on either, not the 600 between the two.
    expect(JSON.stringify(view.last)).not.toMatch(/\d{3,} rating points/);
    expect(view.ratings.map(({ label, points }) => [label, points])).toEqual([
      ["Rapid · Chess.com", [900, 902, 904, 906, 908, 910]],
      ["Rapid · Lichess", [1501, 1503, 1505, 1507, 1509, 1511]],
      ["Blitz · Lichess", []],
    ]);
    expect(view.mainRating).toBe(view.ratings[0].id);
  });

  it("names the site that stopped", () => {
    const view = describeWith(0, {
      checks: { ...DONE, phase: "not-answering", stoppedSite: "lichess" },
    });
    expect(view).toMatchObject({ title: "Lichess isn’t answering." });
  });
});
