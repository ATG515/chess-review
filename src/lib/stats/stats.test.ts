import { describe, expect, it, vi } from "vitest";
import type {
  EngineLine,
  GameAnalysis,
  GameId,
  GameOutcome,
  GameRecord,
} from "@/core";
import { getBlunderCause } from "./blunderCause";
import { getPattern, type HeadlineFacts } from "./headline";
import { getHomeStats, type HomePatterns } from "./home";
import { type GameMeasures, measureGame } from "./measureGame";
import { createGameMeasurer, type StatsWorker } from "./measureGames";
import { getMyGames } from "./myGames";
import { getRatingHistories, getRatingStep } from "./ratings";

const createGame = (
  day: number,
  {
    outcome = "win",
    opening = "Caro-Kann Defense",
    ...overrides
  }: Partial<Omit<GameRecord, "opening">> & {
    outcome?: GameOutcome;
    opening?: string;
  } = {}
): GameRecord => {
  const userSide = overrides.userSide ?? "white";
  const otherSide = userSide === "white" ? "black" : "white";
  const user = { name: "Ann", ratingAfter: 1000 + day };
  const rival = { name: `Rival${day}` };
  return {
    id: `chesscom:${day}`,
    source: "chesscom",
    userSide,
    white: userSide === "white" ? user : rival,
    black: userSide === "white" ? rival : user,
    winner:
      outcome === "draw" ? "draw" : outcome === "win" ? userSide : otherSide,
    ending: "resignation",
    endedAt: new Date(2026, 11, 1 + day, 12).toISOString(),
    timeClass: "rapid",
    timeControl: "600",
    rated: true,
    opening: { name: opening, family: opening },
    // Knights going back and forth: 24 plies with every piece on the board.
    moves: Array.from(
      { length: 24 },
      (_, i) => ["Nf3", "Nf6", "Ng1", "Ng8"][i % 4]
    ),
    finalFen: "",
    pgn: "",
    ...overrides,
  };
};

type Chances = Record<number, number>;

/** `chances` are White's, from a ply onwards: { 21: 90 }. It starts at 50. */
const analyse = (
  game: GameRecord,
  chances: Chances = {},
  preset: GameAnalysis["preset"] = "quick"
): GameAnalysis => {
  let chance = 50;
  const white = Array.from({ length: 25 }, (_, ply) => {
    chance = chances[ply] ?? chance;
    return chance;
  });
  return {
    gameId: game.id,
    preset,
    version: 1,
    analysedAt: "",
    positions: white.map((whiteWinChance) => ({
      lines: [{ moves: [], cp: 0, depth: 1, whiteWinChance }],
    })),
    moves: game.moves.map((_, i) => {
      const isWhite = i % 2 === 0;
      const [before, after] = [white[i], white[i + 1]].map((value) =>
        isWhite ? value : 100 - value
      );
      return {
        ply: i + 1,
        side: isWhite ? "white" : "black",
        quality: before - after > 20 ? "blunder" : "good",
        winChanceBefore: before,
        winChanceAfter: after,
      };
    }),
    accuracy: { white: 80, black: 70 },
  };
};

type Item = [GameRecord, Chances?, GameAnalysis["preset"]?];

const getStats = (items: Item[]) => {
  const measures = new Map<GameId, GameMeasures>();
  for (const [game, chances, preset] of items) {
    const found = measureGame(game, analyse(game, chances, preset));
    if (found) measures.set(game.id, found);
  }
  return getHomeStats(
    items.map(([game]) => game),
    measures
  );
};

const getReady = (items: Item[]): HomePatterns => {
  const stats = getStats(items);
  if (stats.status !== "ready") throw new Error(stats.status);
  return stats;
};

const days = (count: number, from = 0) =>
  Array.from({ length: count }, (_, i) => i + from);

describe("Home", () => {
  it("asks for more games before it shows patterns", () => {
    const stats = getStats([
      ...days(3).map((day): Item => [createGame(day)]),
      ...days(2, 3).map((day): Item => [
        createGame(day, { timeClass: "blitz" }),
      ]),
      // Games against the computer never count.
      ...days(9, 5).map((day): Item => [
        createGame(day, { source: "computer" }),
      ]),
    ]);
    expect(stats).toMatchObject({
      status: "too-few-games",
      timeClass: "rapid",
      games: 3,
      gamesToGo: 7,
      progress: { checked: 5, total: 5 },
    });
  });

  it("waits until enough games are checked, all in the same way", () => {
    const stats = getStats(
      days(12).map((day) =>
        day < 9 ? [createGame(day)] : [createGame(day), {}, "standard"]
      )
    );
    expect(stats).toMatchObject({
      status: "checking",
      progress: { checked: 9, total: 12 },
    });
  });

  it("marks wins that slipped away in the last 20 games", () => {
    const { lastGames, movesToPractise, headline } = getReady([
      // Older than the last 20, so left out.
      [createGame(0, { outcome: "loss" }), { 21: 95, 23: 5 }],
      ...days(16, 1).map((day): Item => [createGame(day), { 21: 95 }]),
      [createGame(17, { outcome: "draw" }), { 21: 95, 23: 50 }],
      [createGame(18, { outcome: "loss" }), { 21: 95, 23: 5 }],
      [createGame(19, { outcome: "loss" })],
      // Black was winning, seen from Black's side.
      [createGame(20, { userSide: "black" }), { 21: 5 }],
    ]);

    expect(lastGames.counts).toEqual({
      win: 17,
      draw: 1,
      loss: 1,
      "never-ahead": 1,
    });
    expect(lastGames.slipped).toBe(2);
    expect(lastGames.games.at(-1)).toEqual({ id: "chesscom:20", mark: "win" });
    expect(
      movesToPractise.map(({ game, moveNumber, move }) => [
        game.id,
        moveNumber,
        move,
      ])
    ).toEqual([
      ["chesscom:17", 12, "Ng1"],
      ["chesscom:18", 12, "Ng1"],
    ]);
    expect(headline.pattern).toBe("finisher");
  });

  it("practises the three costliest moves, oldest first", () => {
    const { movesToPractise } = getReady([
      ...days(10).map((day): Item => [createGame(day)]),
      ...[70, 5, 60, 40, 20].map((after, i): Item => [
        createGame(10 + i, { outcome: "loss" }),
        { 21: 95, 23: after },
      ]),
    ]);
    expect(movesToPractise.map(({ game }) => game.id)).toEqual([
      "chesscom:11",
      "chesscom:13",
      "chesscom:14",
    ]);
  });

  it("follows games from the opening to the result", () => {
    const { flow, stages } = getReady([
      ...days(6).map((day): Item => [createGame(day), { 20: 75 }]),
      ...days(3, 6).map((day): Item => [
        createGame(day, { outcome: "loss" }),
        { 1: 25 },
      ]),
      [createGame(9, { outcome: "draw" })],
    ]);
    expect(flow.afterMove10).toEqual({
      better: 6,
      level: 1,
      worse: 3,
      "over-early": 0,
    });
    expect(flow.levelOrBetter).toEqual({ games: 7, of: 10 });
    expect(flow.toEndgame.reduce((sum, band) => sum + band.games, 0)).toBe(10);
    expect(flow.toResult).toContainEqual({
      from: "no-endgame",
      to: "draw",
      games: 1,
    });
    expect(stages.opening).toEqual({
      blunders: 3,
      moves: 100,
      tag: "work-here",
    });
    expect(stages.middlegame.tag).toBe("holding-up");
  });

  it("lists the best three openings and the worst", () => {
    let day = 0;
    const play = (opening: string, results: string) =>
      [...results].map((result): Item => [
        createGame(day++, {
          opening,
          outcome: result === "W" ? "win" : "loss",
        }),
      ]);
    const { openings } = getReady([
      ...play("Modern Defense", "LL"),
      ...play("Scandinavian Defense", "WWL"),
      ...play("English Opening", "WL"),
      ...play("Caro-Kann Defense", "WW"),
      ...play("Vienna Game", "WWWL"),
      ...play("Petrov’s Defense", "W"),
    ]);
    expect(
      openings.map(({ opening, won, games }) => [opening, won, games])
    ).toEqual([
      ["Caro-Kann", 2, 2],
      ["Vienna", 3, 4],
      ["Scandinavian", 2, 3],
      ["Modern", 0, 2],
    ]);
  });

  it("leaves out openings that are rare among many games", () => {
    let day = 0;
    const play = (opening: string, wins: number, losses: number) =>
      Array.from({ length: wins + losses }, (_, i): Item => [
        createGame(day++ % 28, {
          opening,
          outcome: i < wins ? "win" : "loss",
        }),
      ]);
    const { openings } = getReady([
      ...play("Vienna Game", 30, 20),
      ...play("Caro-Kann Defense", 20, 20),
      ...play("Scandinavian Defense", 10, 20),
      ...play("Modern Defense", 5, 15),
      ...play("English Opening", 2, 0),
    ]);
    expect(openings.map(({ opening }) => opening)).toEqual([
      "Vienna",
      "Caro-Kann",
      "Scandinavian",
      "Modern",
    ]);
  });
});

describe("measuring a game", () => {
  it("knows the endgame by the pieces left", () => {
    const game = createGame(0, {
      startFen: "4k3/8/8/8/8/8/8/4K2R w - - 0 1",
      moves: days(24).map((i) => ["Ke2", "Ke7", "Ke1", "Ke8"][i % 4]),
    });
    const measures = measureGame(game, analyse(game, { 20: 90 }));
    expect(measures?.intoEndgame).toBe("better");
    expect(measures?.movesByStage).toEqual({
      opening: 10,
      middlegame: 0,
      endgame: 2,
    });
  });

  it("refuses an analysis that belongs to another game", () => {
    const game = createGame(0);
    const analysis = analyse(game);
    analysis.positions.pop();
    expect(measureGame(game, analysis)).toBeUndefined();
  });

  it("does the work in a worker, once per analysis", async () => {
    const workers: StatsWorker[] = [];
    const measureGames = createGameMeasurer(() => {
      const worker: StatsWorker = {
        onmessage: null,
        onerror: null,
        terminate: vi.fn(),
        postMessage: vi.fn(({ key, game, analysis }) =>
          queueMicrotask(() =>
            worker.onmessage?.({
              data: { key, measures: measureGame(game, analysis) },
            } as MessageEvent)
          )
        ),
      };
      workers.push(worker);
      return worker;
    });
    const items = days(2).map((day) => {
      const game = createGame(day);
      return { game, analysis: analyse(game) };
    });

    const first = await measureGames(items);
    expect([...first.keys()]).toEqual(["chesscom:0", "chesscom:1"]);
    expect(await measureGames(items)).toEqual(first);
    expect(workers).toHaveLength(1);
    expect(workers[0].postMessage).toHaveBeenCalledTimes(2);
    expect(workers[0].terminate).toHaveBeenCalledTimes(1);
  });

  it("reports a worker that fails, and can try again", async () => {
    const createWorker = vi.fn((): StatsWorker => {
      const worker: StatsWorker = {
        onmessage: null,
        onerror: null,
        terminate: vi.fn(),
        postMessage: () =>
          queueMicrotask(() => worker.onerror?.({} as ErrorEvent)),
      };
      return worker;
    });
    const measureGames = createGameMeasurer(createWorker);
    const game = createGame(0);
    const items = [{ game, analysis: analyse(game) }];

    await expect(measureGames(items)).rejects.toThrow("statistics");
    await expect(measureGames(items)).rejects.toThrow("statistics");
    expect(createWorker).toHaveBeenCalledTimes(2);
  });
});

describe("Home's headline", () => {
  const facts: HeadlineFacts = {
    games: 20,
    lostOnTime: 0,
    ahead: 0,
    aheadAndWon: 0,
    behind: 0,
    behindAndSaved: 0,
    pastMove10: 20,
    worseAfterMove10: 0,
    blunderRates: { opening: 2, middlegame: 4, endgame: 3 },
    endgameMoves: 200,
  };

  it.each<[string, Partial<HeadlineFacts>]>([
    ["clock", { lostOnTime: 4, ahead: 14, aheadAndWon: 9 }],
    ["slips", { ahead: 14, aheadAndWon: 9 }],
    ["opening", { worseAfterMove10: 8 }],
    ["neutral", { pastMove10: 4, worseAfterMove10: 4 }],
    ["endgame", { blunderRates: { opening: 2, middlegame: 4, endgame: 5 } }],
    ["comebacks", { behind: 8, behindAndSaved: 2 }],
    ["finisher", { ahead: 8, aheadAndWon: 6 }],
    ["rarely-ahead", { ahead: 4, aheadAndWon: 3 }],
    ["neutral", { ahead: 4, aheadAndWon: 2 }],
    ["neutral", {}],
  ])("is about %s", (pattern, changes) => {
    expect(getPattern({ ...facts, ...changes })).toBe(pattern);
  });
});

describe("what went wrong", () => {
  const line = (moves: string[], mate?: number): EngineLine => ({
    moves,
    ...(mate === undefined ? { cp: 0 } : { mate }),
    depth: 1,
    whiteWinChance: 50,
  });
  const pieces = (row1: string, row5 = "8") =>
    `3r2k1/5ppp/8/${row5}/8/8/5PPP/${row1}`;
  const before = `${pieces("3Q2K1")} w - - 0 1`;
  const queenOnD5 = `${pieces("6K1", "3Q4")} b - - 1 1`;
  const quietMove = `${pieces("3Q2K1")} b - - 1 1`;

  it("sees a piece left to be taken", () => {
    expect(
      getBlunderCause(before, queenOnD5, line(["h2h3"]), line(["d8d5"]))
    ).toBe("left-something-to-take");
  });

  it("sees winning material or a checkmate that was missed", () => {
    expect(
      getBlunderCause(before, quietMove, line(["d1d8"]), line(["g7g6"]))
    ).toBe("missed-winning-material");
    expect(
      getBlunderCause(before, queenOnD5, line(["d1d8"], 1), line(["d8d5"]))
    ).toBe("missed-winning-material");
  });

  it("sees a tactic that forces checkmate", () => {
    expect(
      getBlunderCause(before, quietMove, line(["d1d8"]), line(["d8d1"], -1))
    ).toBe("walked-into-tactic");
  });

  it("otherwise blames the position", () => {
    expect(
      getBlunderCause(before, quietMove, line(["g2g3"]), line(["g7g6"]))
    ).toBe("weakened-position");
  });
});

describe("Review games", () => {
  const games = [
    createGame(0, { timeClass: "blitz", outcome: "loss" }),
    createGame(1, { opening: "Queen’s Gambit Accepted", outcome: "draw" }),
    createGame(2),
    createGame(-1, { source: "computer", timeClass: "untimed" }),
  ];

  it("counts tabs, months and results", () => {
    const { tabs, months, totals } = getMyGames(games, {
      tab: "rapid",
      month: "2026-12",
      outcome: "win",
    });
    expect(tabs).toEqual({ all: 3, blitz: 1, bullet: 0, rapid: 2 });
    expect(months).toEqual(["2026-12", "2026-11"]);
    expect(totals).toEqual({ win: 1, draw: 1, loss: 0 });
  });

  it("finds an opponent or opening, however it is typed", () => {
    const search = (text: string) =>
      getMyGames(games, { tab: "all", search: text });

    expect(search("queens gambit").matches).toEqual({
      count: 1,
      totals: { win: 0, draw: 1, loss: 0 },
      opening: "Queen’s Gambit Accepted",
    });
    expect(search("RIVAL2").days).toHaveLength(1);
    expect(search("caro kann").matches.totals.win).toBe(2);
    expect(search("sicilian").days).toEqual([]);
  });

  it("puts games on the device's own days, newest first", () => {
    const late = new Date(2026, 11, 20, 23, 59).toISOString();
    const early = new Date(2026, 11, 21, 0, 1).toISOString();
    const { days: shown } = getMyGames(
      [createGame(0, { endedAt: late }), createGame(1, { endedAt: early })],
      { tab: "all" }
    );
    expect(shown.map(({ date }) => date)).toEqual(["2026-12-21", "2026-12-20"]);
  });
});

it("shows how ratings moved, leaving out unrated games", () => {
  const [rapid, bullet, ...others] = getRatingHistories(
    [
      createGame(2),
      createGame(1, { white: { name: "Ann", ratingAfter: 1100 } }),
      createGame(3, { rated: false }),
    ],
    { rapid: { rating: 1005 }, bullet: { rating: 504, lastPlayedAt: "2024" } }
  );
  expect(rapid.current).toBe(1005);
  expect(rapid.points.map(({ rating }) => rating)).toEqual([1100, 1002]);
  expect(rapid.peak?.rating).toBe(1100);
  expect(bullet).toMatchObject({
    current: 504,
    points: [],
    lastPlayedAt: "2024",
  });
  expect(others).toEqual([]);
});

it("compares each game's rating only with the same account's", () => {
  const games = Array.from({ length: 14 }, (_, i) =>
    createGame(i, {
      account: { site: i % 2 ? "lichess" : "chesscom", username: "Ann" },
      white: { name: "Ann", ratingAfter: (i % 2 ? 1500 : 900) + i * 4 },
    })
  );
  expect(getRatingStep(games)).toBe(8);
});
