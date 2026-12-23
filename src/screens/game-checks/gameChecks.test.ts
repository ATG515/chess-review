import { describe, expect, it, vi } from "vitest";
import type {
  ChessAccount,
  GameAnalysis,
  GameId,
  GameRecord,
  TimeClass,
} from "@/core";
import type { GamesCursor } from "@/lib/games";
import { type FoundPlayer, GameChecks } from "./gameChecks";
import type { Progress } from "@/lib/progress";
import { isSameAccount } from "../sites";
import { pickGames, pickOlderGames } from "./pickGames";

const ACCOUNT: ChessAccount = { site: "chesscom", username: "Ann" };
const NOTE = "allGames:chesscom:ann";
const START = "2026/12" as GamesCursor;
const FOUND: FoundPlayer = {
  player: { ...ACCOUNT, ratings: {} },
  start: START,
};

const game = (number: number, timeClass: TimeClass = "rapid") =>
  ({
    id: `chesscom:${number}`,
    source: "chesscom",
    account: ACCOUNT,
    timeClass,
    endedAt: new Date(Date.UTC(2026, 10, 1) + number * 3_600_000).toISOString(),
  }) as GameRecord;
const games = (count: number, timeClass?: TimeClass) =>
  Array.from({ length: count }, (_, i) => game(i + 1, timeClass));

/** Everything the job uses, kept in memory. */
const setUp = (engines = 2) => {
  const clock = { now: Date.UTC(2026, 11, 22) };
  const saved = new Map<GameId, GameRecord>();
  const analyses = new Map<GameId, GameAnalysis>();
  const settings = new Map<string, unknown>();
  const notes = new Map<string, string>();
  const shutdown = vi.fn();

  const parts = {
    findPlayer: vi.fn(async () => ({ status: "found" as const, ...FOUND })),
    loadGames: vi.fn(),
    progress: {
      listGames: async ({
        account,
        accounts = account && [account],
      }: Parameters<Progress["listGames"]>[0] = {}) =>
        [...saved.values()]
          .filter(
            (item) =>
              !accounts || accounts.some((a) => isSameAccount(item.account, a))
          )
          .sort((a, b) => b.endedAt.localeCompare(a.endedAt)),
      listChessAccounts: vi.fn(async () => [ACCOUNT]),
      saveGames: async (list: GameRecord[]) =>
        list.forEach((item) => saved.set(item.id, item)),
      getAnalysis: async (id: GameId) => analyses.get(id),
      saveAnalysis: async (analysis: GameAnalysis) =>
        void analyses.set(analysis.gameId, analysis),
      saveOlderGames: vi.fn(async (list: GameRecord[]) =>
        list.forEach((item) => saved.has(item.id) || saved.set(item.id, item))
      ),
      saveOlderAnalyses: vi.fn(async (list: GameAnalysis[]) =>
        list.forEach((analysis) => analyses.set(analysis.gameId, analysis))
      ),
      getNote: async (name: string) => notes.get(name),
      saveNote: async (name: string, value: string) =>
        void notes.set(name, value),
      saveChessAccount: vi.fn(async () => {}),
      getSetting: async (name: string) => settings.get(name),
      saveSetting: async (name: string, value: unknown) =>
        void settings.set(name, value),
    },
    createEngine: vi.fn(async () => ({ shutdown })),
    analyseGame: vi.fn(
      async (_: unknown, { id }: GameRecord) => ({ gameId: id }) as GameAnalysis
    ),
    measureGames: vi.fn(async () => new Map()),
    countEngines: () => engines,
    now: () => clock.now,
  };
  parts.loadGames.mockResolvedValue({
    status: "loaded",
    games: games(3),
    next: null,
  });
  const checks = new GameChecks(
    parts as unknown as ConstructorParameters<typeof GameChecks>[0]
  );
  const phases: string[] = [];
  checks.watch(() => {
    const { phase } = checks.getState();
    if (phases.at(-1) !== phase) phases.push(phase);
  });
  const until = (phase: string) =>
    vi.waitFor(() => expect(checks.getState().phase).toBe(phase));
  return {
    checks,
    parts,
    saved,
    analyses,
    settings,
    notes,
    shutdown,
    clock,
    phases,
    until,
  };
};

describe("the first load", () => {
  it("collects, checks, measures and saves everything", async () => {
    const { checks, parts, saved, analyses, shutdown, phases, until } = setUp();
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");

    expect(phases).toEqual([
      "idle",
      "collecting",
      "checking",
      "finishing",
      "done",
    ]);
    expect(checks.getState()).toMatchObject({
      collected: 3,
      toCheck: 3,
      checked: 3,
    });
    expect(saved.size).toBe(3);
    expect(analyses.size).toBe(3);
    // The player was only just looked up.
    expect(parts.findPlayer).not.toHaveBeenCalled();
    expect(shutdown).toHaveBeenCalledTimes(2);
  });

  it("does nothing when it is already running", async () => {
    const { checks, parts, until } = setUp();
    checks.start([ACCOUNT], { found: FOUND });
    checks.start([{ ...ACCOUNT, username: "ann" }]);
    await until("done");
    expect(parts.loadGames).toHaveBeenCalledTimes(1);
  });

  it("goes on when one game can't be read", async () => {
    const { checks, parts, until } = setUp();
    vi.spyOn(console, "error").mockImplementation(() => {});
    parts.analyseGame.mockRejectedValueOnce(new Error("bad move"));
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(checks.getState().checked).toBe(3);
  });

  it("says so when the engine can't run", async () => {
    const { checks, parts, until, saved } = setUp();
    vi.spyOn(console, "error").mockImplementation(() => {});
    parts.createEngine.mockRejectedValue(new Error("no engine"));
    checks.start([ACCOUNT], { found: FOUND });
    await until("failed");
    expect(saved.size).toBe(3);
  });
});

describe("when the site stops answering", () => {
  it("keeps what came and carries on from there", async () => {
    const { checks, parts, saved, until } = setUp();
    const next = "2026/11" as GamesCursor;
    parts.loadGames.mockResolvedValueOnce({
      status: "not-answering",
      retryAt: 5,
      games: games(2),
      next,
    });
    checks.start([ACCOUNT], { found: FOUND });
    await until("not-answering");
    expect(checks.getState()).toMatchObject({ collected: 2, retryAt: 5 });
    expect(saved.size).toBe(2);

    checks.start([ACCOUNT]);
    await until("done");
    expect(parts.loadGames.mock.calls[1][1]).toBe(next);
  });

  it("doesn't matter if the games are already here", async () => {
    const { checks, parts, clock, phases, until } = setUp();
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    clock.now += 60 * 60 * 1000;
    parts.findPlayer.mockResolvedValueOnce({
      status: "not-answering",
      retryAt: 5,
    } as never);
    checks.start([ACCOUNT]);
    await vi.waitFor(() => expect(parts.measureGames).toHaveBeenCalledTimes(2));
    expect(phases.at(-1)).toBe("done");
    expect(phases).not.toContain("not-answering");
  });
});

it("asks for every missing game again when an update stops halfway", async () => {
  const { checks, parts, saved, clock, until } = setUp();
  parts.loadGames.mockResolvedValueOnce({
    status: "loaded",
    games: games(35),
    next: null,
  });
  checks.start([ACCOUNT], { found: FOUND });
  await until("done");

  // Of games 36 to 40, only the newest two arrive.
  clock.now += 60 * 60 * 1000;
  parts.loadGames.mockResolvedValueOnce({
    status: "not-answering",
    retryAt: 5,
    games: [game(40), game(39)],
    next: "2026/11" as GamesCursor,
  });
  checks.start([ACCOUNT]);
  await vi.waitFor(() => expect(parts.measureGames).toHaveBeenCalledTimes(2));
  expect(checks.getState().lastUpdate?.answered).toBe(false);

  parts.loadGames.mockResolvedValueOnce({
    status: "loaded",
    games: [40, 39, 38, 37, 36].map((number) => game(number)),
    next: null,
  });
  await vi.waitFor(() => {
    checks.start([ACCOUNT]);
    expect(parts.loadGames).toHaveBeenCalledTimes(3);
  });
  expect(parts.loadGames.mock.calls[2][1]).toBe(START);
  expect(parts.loadGames.mock.calls[2][2].since).toBe(game(35).endedAt);
  await vi.waitFor(() => expect(saved.size).toBe(40));
});

describe("coming back", () => {
  it("downloads nothing within 15 minutes and checks only what is left", async () => {
    const { checks, parts, saved, analyses, settings, notes, clock, until } =
      setUp();
    notes.set(NOTE, "all");
    games(3).forEach((item) => saved.set(item.id, item));
    analyses.set("chesscom:1", {
      gameId: "chesscom:1",
    } as unknown as GameAnalysis);
    settings.set("collected:chesscom:ann", new Date(clock.now).toISOString());

    checks.start([ACCOUNT]);
    await until("done");
    expect(parts.findPlayer).not.toHaveBeenCalled();
    expect(parts.loadGames).not.toHaveBeenCalled();
    expect(parts.analyseGame).toHaveBeenCalledTimes(2);
  });

  it("asks only for newer games later on, without leaving done", async () => {
    const { checks, parts, clock, phases, until } = setUp();
    parts.loadGames.mockResolvedValueOnce({
      status: "loaded",
      games: games(35),
      next: null,
    });
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    const before = phases.length;

    clock.now += 60 * 60 * 1000;
    parts.loadGames.mockResolvedValueOnce({
      status: "loaded",
      games: [],
      next: null,
    });
    checks.start([ACCOUNT]);
    await vi.waitFor(() => expect(parts.measureGames).toHaveBeenCalledTimes(2));
    expect(parts.loadGames.mock.calls[1][2].since).toBe(game(35).endedAt);
    expect(phases).toHaveLength(before);
  });
});

it("asks again straight away for Get new games", async () => {
  const { checks, parts, until } = setUp();
  checks.start([ACCOUNT], { found: FOUND });
  await until("done");
  parts.loadGames.mockResolvedValueOnce({
    status: "loaded",
    games: games(5),
    next: null,
  });
  checks.start([ACCOUNT], { refresh: true });
  await vi.waitFor(() =>
    expect(checks.getState().lastUpdate).toEqual({
      newGames: 2,
      answered: true,
      site: "chesscom",
    })
  );
});

describe("the older games", () => {
  const YEAR_AGO = Date.UTC(2025, 11, 22);
  const DAY = 24 * 60 * 60 * 1000;
  /** Ended this many days after the year began. */
  const old = (day: number) => ({
    ...game(1000 + day),
    endedAt: new Date(YEAR_AGO + day * DAY).toISOString(),
  });
  const page = (list: GameRecord[], next: string | null) => ({
    status: "loaded",
    games: list,
    next: next as GamesCursor | null,
  });

  it("follows once the newest games are checked, a page at a time", async () => {
    const { checks, parts, saved, notes, phases, until } = setUp();
    parts.loadGames
      .mockResolvedValueOnce(page(games(35), "2026/02"))
      .mockResolvedValueOnce(page([old(50)], "2025/12"))
      .mockResolvedValueOnce(page([old(5), old(-500)], null));
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    await vi.waitFor(() => expect(notes.get(NOTE)).toBe("all"));

    expect(parts.loadGames.mock.calls.map((call) => call[1])).toEqual([
      START,
      "2026/02",
      "2025/12",
    ]);
    // However long ago they were.
    expect(saved.size).toBe(38);
    // They are among the newest 40, so they are checked, without leaving Home.
    await vi.waitFor(() => expect(parts.analyseGame).toHaveBeenCalledTimes(38));
    expect(phases.filter((phase) => phase === "collecting")).toHaveLength(1);
  });

  it("carries on where the site stopped answering", async () => {
    const { checks, parts, saved, notes, until } = setUp();
    parts.loadGames
      .mockResolvedValueOnce(page(games(35), "2026/03"))
      .mockResolvedValueOnce({
        ...page([], "2026/03"),
        status: "not-answering",
        retryAt: 5,
      });
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    await vi.waitFor(() => expect(parts.loadGames).toHaveBeenCalledTimes(2));
    expect(notes.get(NOTE)).toBe("2026/03");
    expect(checks.getState().phase).toBe("done");

    parts.loadGames.mockResolvedValueOnce(page([old(80)], null));
    await vi.waitFor(() => {
      checks.start([ACCOUNT]);
      expect(notes.get(NOTE)).toBe("all");
    });
    expect(saved.size).toBe(36);
  });

  it("also comes for people who had the app before", async () => {
    const { checks, parts, saved, settings, notes, clock } = setUp();
    games(35).forEach((item) => saved.set(item.id, item));
    settings.set("collected:chesscom:ann", new Date(clock.now).toISOString());
    parts.loadGames
      .mockResolvedValueOnce(page([], null))
      .mockResolvedValueOnce(page(games(35), "2026/04"))
      .mockResolvedValueOnce(page([old(100)], null));
    checks.start([ACCOUNT]);
    await vi.waitFor(() => expect(notes.get(NOTE)).toBe("all"));

    expect(parts.loadGames.mock.calls[0][2].since).toBe(game(35).endedAt);
    expect(parts.loadGames.mock.calls[1][1]).toBe(START);
    expect(saved.size).toBe(36);
  });

  it("stops at 3,000 games", async () => {
    const { checks, parts, saved, notes, until } = setUp();
    parts.loadGames
      .mockResolvedValueOnce(page(games(30), "2026/10"))
      .mockResolvedValueOnce(
        page(
          Array.from({ length: 2990 }, (_, i) => ({
            ...old(200),
            id: `chesscom:old${i}` as GameId,
          })),
          "2026/09"
        )
      );
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    await vi.waitFor(() => expect(notes.get(NOTE)).toBe("all"));
    expect(parts.loadGames).toHaveBeenCalledTimes(2);
    expect(saved.size).toBe(3020);
  });

  it("doesn't hold up Get new games", async () => {
    const { checks, parts, until } = setUp();
    parts.loadGames
      .mockResolvedValueOnce(page(games(35), "2026/02"))
      .mockReturnValueOnce(new Promise(() => {}))
      .mockResolvedValueOnce(page([game(36)], null));
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    await vi.waitFor(() => expect(parts.loadGames).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => {
      checks.start([ACCOUNT], { refresh: true });
      expect(checks.getState().lastUpdate?.newGames).toBe(1);
    });
  });

  it("saves nothing after logging out", async () => {
    const { checks, parts, until } = setUp();
    let finish: (result: unknown) => void = () => {};
    parts.loadGames
      .mockResolvedValueOnce(page(games(35), "2026/02"))
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    await vi.waitFor(() => expect(parts.loadGames).toHaveBeenCalledTimes(2));
    expect(checks.getState().older).toBe("loading");
    checks.stop();
    expect(checks.getState().older).toBeUndefined();
    finish(page([old(50)], null));
    await new Promise((resolve) => setTimeout(resolve));
    expect(parts.progress.saveOlderGames).not.toHaveBeenCalled();
  });
});

describe("checking the older games", () => {
  it("follows in the background, without leaving done", async () => {
    const { checks, parts, analyses, phases, until } = setUp();
    parts.loadGames.mockResolvedValueOnce({
      status: "loaded",
      games: [
        ...games(65),
        ...games(5, "blitz").map((item, i) => ({
          ...item,
          id: `chesscom:b${i}` as GameId,
        })),
      ],
      next: null,
    });
    const seen: unknown[] = [];
    checks.watch(() => {
      const { older } = checks.getState();
      if (seen.at(-1) !== older) seen.push(older);
    });
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    await vi.waitFor(() => expect(seen).toEqual(["checking", undefined]));

    // Every rapid game. Of the others, only those among the first 40.
    for (const { id } of games(65)) expect(analyses.has(id)).toBe(true);
    expect(phases.at(-1)).toBe("done");
    // A few at a time, because Home counts everything again after each.
    const sizes = parts.progress.saveOlderAnalyses.mock.calls.map(
      ([list]) => list.length
    );
    expect(sizes.length).toBeLessThanOrEqual(5);
    expect(sizes.reduce((a, b) => a + b)).toBe(analyses.size - 40);
  });

  it("checks at most 500", () => {
    expect(pickOlderGames(games(700))).toHaveLength(500);
    expect(pickOlderGames(games(700))[0].id).toBe("chesscom:700");
  });

  it("stops when logging out", async () => {
    const { checks, parts, until } = setUp(1);
    parts.loadGames.mockResolvedValueOnce({
      status: "loaded",
      games: games(60),
      next: null,
    });
    let calls = 0;
    parts.analyseGame.mockImplementation(async (_: unknown, { id }) =>
      ++calls > 40
        ? new Promise<GameAnalysis>(() => {})
        : ({ gameId: id } as GameAnalysis)
    );
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    await vi.waitFor(() => expect(calls).toBe(41));
    checks.stop();
    await new Promise((resolve) => setTimeout(resolve));
    expect(checks.getState().older).toBeUndefined();
    expect(parts.progress.saveOlderAnalyses).not.toHaveBeenCalled();
  });
});

describe("stopping", () => {
  it("shuts the engines down and forgets the job", async () => {
    const { checks, parts, shutdown, until } = setUp();
    parts.analyseGame.mockImplementation(() => new Promise(() => {}));
    checks.start([ACCOUNT], { found: FOUND });
    await until("checking");
    await vi.waitFor(() => expect(parts.analyseGame).toHaveBeenCalled());
    checks.stop();
    expect(shutdown).toHaveBeenCalledTimes(2);
    expect(checks.getState()).toEqual({
      phase: "idle",
      collected: 0,
      toCheck: 0,
      checked: 0,
    });
  });

  it("saves nothing that arrives afterwards", async () => {
    const { checks, parts, saved, until } = setUp();
    let finish: (result: unknown) => void = () => {};
    parts.loadGames.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    checks.start([ACCOUNT], { found: FOUND });
    await until("collecting");
    await vi.waitFor(() => expect(parts.loadGames).toHaveBeenCalled());
    checks.stop();
    finish({ status: "loaded", games: games(3), next: null });
    await new Promise((resolve) => setTimeout(resolve));
    expect(saved.size).toBe(0);
  });
});

describe("several accounts", () => {
  const LICHESS: ChessAccount = { site: "lichess", username: "Ann" };
  const SECOND: ChessAccount = { site: "chesscom", username: "Bo" };
  const gameOf = (account: ChessAccount, number: number) => ({
    ...game(number),
    id: `${account.site}:${account.username}${number}` as GameId,
    account,
  });
  /** Every account has games, except those whose site isn't answering. */
  const answer = (
    parts: ReturnType<typeof setUp>["parts"],
    silent: ChessAccount["site"][] = [],
    count = 30
  ) => {
    parts.findPlayer.mockImplementation((async (
      site: ChessAccount["site"],
      username: string
    ) =>
      silent.includes(site)
        ? { status: "not-answering", retryAt: 5 }
        : {
            status: "found",
            player: { site, username, ratings: {} },
            start: START,
          }) as never);
    parts.loadGames.mockImplementation(async (account: ChessAccount) => ({
      status: "loaded",
      games: Array.from({ length: count }, (_, i) => gameOf(account, i + 1)),
      next: null,
    }));
  };

  it("collects each and checks the newest of all together", async () => {
    const { checks, parts, saved, until } = setUp();
    answer(parts);
    checks.start([ACCOUNT, LICHESS]);
    await until("done");
    expect(saved.size).toBe(60);
    expect(checks.getState()).toMatchObject({
      collected: 60,
      toCheck: 40,
      checked: 40,
      lastUpdate: { newGames: 60, answered: true },
    });
    // The first ones. The background goes on with the rest.
    const sites = parts.analyseGame.mock.calls
      .slice(0, 40)
      .map(([, { source, account }]) => (account ? account.site : source));
    expect(sites.filter((site) => site === "lichess")).toHaveLength(20);
  });

  it("goes on with the others when one site stops", async () => {
    const { checks, parts, saved, until } = setUp();
    answer(parts, ["lichess"]);
    checks.start([ACCOUNT, LICHESS]);
    await until("done");
    expect(saved.size).toBe(30);
    expect(checks.getState().lastUpdate).toMatchObject({
      newGames: 30,
      answered: false,
      site: "lichess",
    });
  });

  it("doesn't ask a site again that has just stopped", async () => {
    const { checks, parts, until } = setUp();
    answer(parts, ["chesscom"]);
    checks.start([ACCOUNT, SECOND]);
    await until("not-answering");
    expect(parts.findPlayer).toHaveBeenCalledTimes(1);
    expect(checks.getState()).toMatchObject({
      stoppedSite: "chesscom",
      retryAt: 5,
    });
  });

  it("starts over when another account is added", async () => {
    const { checks, parts, until, saved } = setUp();
    answer(parts, [], 3);
    checks.start([ACCOUNT]);
    await until("done");
    checks.start([ACCOUNT, LICHESS]);
    expect(checks.getState().phase).toBe("idle");
    await until("done");
    expect(saved.size).toBe(6);
    // The first account's games were only just asked for.
    expect(parts.loadGames).toHaveBeenCalledTimes(2);
  });

  it("share the most games that are kept", async () => {
    const { checks, parts, saved, notes, until } = setUp();
    parts.progress.listChessAccounts.mockResolvedValue([ACCOUNT, LICHESS]);
    parts.loadGames
      .mockResolvedValueOnce({
        status: "loaded",
        games: games(30),
        next: "2026/10" as GamesCursor,
      })
      .mockResolvedValueOnce({
        status: "loaded",
        games: Array.from({ length: 1480 }, (_, i) => gameOf(ACCOUNT, 100 + i)),
        next: "2026/09" as GamesCursor,
      });
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    await vi.waitFor(() => expect(notes.get(NOTE)).toBe("all"));
    expect(saved.size).toBe(1510);
    expect(parts.loadGames).toHaveBeenCalledTimes(2);
  });
});

describe("pickGames", () => {
  it("starts with the kind played most and stops at 40", () => {
    const blitz = games(100, "blitz").map((item) => ({
      ...item,
      id: `chesscom:b${item.id}` as GameId,
    }));
    const picked = pickGames([...games(120), ...blitz]);
    expect(picked).toHaveLength(40);
    expect(picked.slice(0, 20).every((g) => g.timeClass === "rapid")).toBe(
      true
    );
    expect(picked[0].id).toBe("chesscom:120");
    expect(new Set(picked).size).toBe(40);
  });

  it("goes by what was played lately, not most of the year", () => {
    const spring = games(500, "bullet").map((item) => ({
      ...item,
      endedAt: item.endedAt.replace("2026", "2025"),
    }));
    const lately = Array.from({ length: 60 }, (_, i) => game(600 + i));
    expect(pickGames([...spring, ...lately])[0].timeClass).toBe("rapid");
  });

  it("leaves out games against the computer", () => {
    expect(pickGames([{ ...game(1), source: "computer" }])).toEqual([]);
  });
});
