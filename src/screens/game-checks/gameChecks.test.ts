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
import { pickMainGames, pickOtherGames } from "./pickGames";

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
const twoDaysBefore = (number: number) => game(number - 48).endedAt;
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
      hasOldAnalysis: vi.fn<(id: GameId) => Promise<boolean>>(
        async () => false
      ),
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
    analyseGame: vi.fn<
      (
        engine: unknown,
        game: GameRecord,
        options: { finished: Map<string, unknown> }
      ) => Promise<GameAnalysis>
    >(async (_, { id }) => ({ gameId: id }) as GameAnalysis),
    measureGames: vi.fn(async () => new Map()),
    getPeriodStart: vi.fn(async () => ""),
    getTimeClass: vi.fn(async (): Promise<TimeClass | null> => null),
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
  expect(parts.loadGames.mock.calls[2][2].since).toBe(twoDaysBefore(35));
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
    expect(parts.loadGames.mock.calls[1][2].since).toBe(twoDaysBefore(35));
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

  it("come before anything is checked, a page at a time", async () => {
    const { checks, parts, saved, notes, phases, until } = setUp();
    parts.loadGames
      .mockResolvedValueOnce(page(games(35), "2026/02"))
      .mockResolvedValueOnce(page([old(50)], "2025/12"))
      .mockResolvedValueOnce(page([old(5), old(-500)], null));
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(notes.get(NOTE)).toBe("all");

    expect(parts.loadGames.mock.calls.map((call) => call[1])).toEqual([
      START,
      "2026/02",
      "2025/12",
    ]);
    // However long ago they were.
    expect(saved.size).toBe(38);
    expect(checks.getState()).toMatchObject({
      collected: 38,
      toCheck: 38,
      checked: 38,
    });
    expect(parts.analyseGame).toHaveBeenCalledTimes(38);
    expect(phases.filter((phase) => phase === "collecting")).toHaveLength(1);
  });

  it("carries on where the site stopped answering", async () => {
    const { checks, parts, saved, notes, clock, phases, until } = setUp();
    parts.loadGames
      .mockResolvedValueOnce(page(games(35), "2026/03"))
      .mockResolvedValueOnce({
        ...page([], "2026/03"),
        status: "not-answering",
        retryAt: clock.now + 60_000,
      });
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(parts.loadGames).toHaveBeenCalledTimes(2);
    expect(notes.get(NOTE)).toBe("2026/03");

    // Going back to Home doesn't ask again, or it would never stay there.
    const before = phases.length;
    await new Promise((resolve) => setTimeout(resolve));
    checks.start([ACCOUNT]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(parts.loadGames).toHaveBeenCalledTimes(2);
    expect(phases).toHaveLength(before);

    clock.now += 60_000;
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

    expect(parts.loadGames.mock.calls[0][2].since).toBe(twoDaysBefore(35));
    expect(parts.loadGames.mock.calls[1][1]).toBe(START);
    expect(saved.size).toBe(36);
  });

  it("stop at the start of the period, and go on when it gets longer", async () => {
    const { checks, parts, saved, until } = setUp();
    parts.getPeriodStart.mockResolvedValue(old(100).endedAt);
    parts.loadGames
      .mockResolvedValueOnce(page(games(35), "2026/05"))
      .mockResolvedValueOnce(page([old(120), old(90)], "2026/01"))
      .mockResolvedValueOnce(page([old(20)], null));
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(parts.loadGames).toHaveBeenCalledTimes(2);
    expect(saved.size).toBe(37);
    // The one from before the period is kept, but not checked.
    expect(checks.getState().toCheck).toBe(36);

    parts.getPeriodStart.mockResolvedValue("");
    checks.stop();
    checks.start([ACCOUNT]);
    await until("done");
    expect(parts.loadGames.mock.calls[2][1]).toBe("2026/01");
    expect(checks.getState().toCheck).toBe(38);
  });

  it("check another kind once it is picked, without asking the site", async () => {
    const { checks, parts, until } = setUp();
    const bullet = Array.from({ length: 12 }, (_, i) =>
      game(100 + i, "bullet")
    );
    parts.loadGames.mockResolvedValueOnce(
      page([...games(35), ...bullet], null)
    );
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(checks.getState().toCheck).toBe(35);

    parts.getTimeClass.mockResolvedValue("bullet");
    checks.restart([ACCOUNT]);
    expect(checks.getState().phase).toBe("idle");
    await until("done");
    expect(parts.loadGames).toHaveBeenCalledTimes(1);
    expect(checks.getState().toCheck).toBeLessThanOrEqual(12);
    expect(
      new Set(parts.analyseGame.mock.calls.map(([, { id }]) => id)).size
    ).toBe(47);
  });

  it("aren't loaded twice when the login already did", async () => {
    const { checks, parts, saved, notes, until } = setUp();
    checks.start([ACCOUNT], {
      found: {
        ...FOUND,
        loaded: { games: games(150).reverse(), next: "2026/01" as GamesCursor },
      },
    });
    parts.loadGames.mockResolvedValueOnce(page([old(20)], null));
    await until("done");
    expect(parts.loadGames).toHaveBeenCalledTimes(1);
    expect(parts.loadGames.mock.calls[0][1]).toBe("2026/01");
    expect(saved.size).toBe(151);
    expect(notes.get(NOTE)).toBe("all");
    // Only the newest take up room in the account.
    expect(parts.progress.saveOlderGames.mock.calls[0][0]).toHaveLength(50);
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

  it("saves nothing after logging out", async () => {
    const { checks, parts } = setUp();
    let finish: (result: unknown) => void = () => {};
    parts.loadGames
      .mockResolvedValueOnce(page(games(35), "2026/02"))
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    checks.start([ACCOUNT], { found: FOUND });
    await vi.waitFor(() => expect(parts.loadGames).toHaveBeenCalledTimes(2));
    expect(checks.getState().phase).toBe("collecting");
    checks.stop();
    finish(page([old(50)], null));
    await new Promise((resolve) => setTimeout(resolve));
    expect(parts.progress.saveOlderGames).not.toHaveBeenCalled();
  });
});

describe("checking every game", () => {
  const load = (list: GameRecord[]) => ({
    status: "loaded",
    games: list,
    next: null,
  });

  it("is done once all of the main kind are, and does a few others after", async () => {
    const { checks, parts, analyses, phases, until } = setUp();
    const blitz = games(5, "blitz").map((item, i) => ({
      ...item,
      id: `chesscom:b${i}` as GameId,
    }));
    parts.loadGames.mockResolvedValueOnce(load([...games(65), ...blitz]));
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(checks.getState()).toMatchObject({ toCheck: 65, checked: 65 });
    for (const { id } of games(65)) expect(analyses.has(id)).toBe(true);

    await vi.waitFor(() => expect(analyses.size).toBe(70));
    expect(phases.at(-1)).toBe("done");
    // The newest 20 go into the account. The rest stay in this browser.
    const older = parts.progress.saveOlderAnalyses.mock.calls.flatMap(
      ([list]) => list
    );
    expect(older).toHaveLength(45);
  });

  it("says how long the rest takes", async () => {
    const { checks, parts, clock, until } = setUp(1);
    parts.loadGames.mockResolvedValueOnce(load(games(20)));
    parts.analyseGame.mockImplementation(async (_: unknown, { id }) => {
      clock.now += 3000;
      return { gameId: id } as GameAnalysis;
    });
    const left = new Map<number, number | undefined>();
    checks.watch(() => {
      const { checked, msLeft } = checks.getState();
      left.set(checked, msLeft);
    });
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(left.get(2)).toBeUndefined();
    expect(left.get(10)).toBe(30_000);
    expect(left.get(20)).toBe(0);
  });

  it("says when games are checked again", async () => {
    const { checks, parts, until } = setUp();
    parts.loadGames.mockResolvedValueOnce(load(games(20)));
    parts.progress.hasOldAnalysis.mockImplementation(
      async (id) => id === "chesscom:7"
    );
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(checks.getState().isAgain).toBe(true);
  });

  it("knows the first check of a player's games, also after a pause", async () => {
    const { checks, parts, analyses, saved, clock, until } = setUp();
    parts.loadGames.mockResolvedValueOnce(load(games(20)));
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(checks.getState().isFirst).toBe(true);

    // Closed halfway: the newest were checked first.
    games(9).forEach(({ id }) => analyses.delete(id));
    checks.restart([ACCOUNT]);
    await until("done");
    expect(checks.getState()).toMatchObject({ isFirst: true, queued: 9 });

    // Back after many new games.
    games(35).forEach((item) => saved.set(item.id, item));
    clock.now += 1000;
    checks.restart([ACCOUNT]);
    await until("done");
    expect(checks.getState()).toMatchObject({ isFirst: false, queued: 15 });
  });

  it("doesn't count the time that a phone was locked", async () => {
    const { checks, parts, clock, until } = setUp(1);
    parts.loadGames.mockResolvedValueOnce(load(games(20)));
    let calls = 0;
    parts.analyseGame.mockImplementation(async (_: unknown, { id }) => {
      clock.now += ++calls === 5 ? 3_600_000 : 3000;
      return { gameId: id } as GameAnalysis;
    });
    let left: number | undefined;
    checks.watch(() => {
      const { checked, msLeft } = checks.getState();
      if (checked === 10) left = msLeft;
    });
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(left).toBe(36_000);
  });

  it("makes way for a game that someone opens, and goes on after", async () => {
    const { checks, parts, shutdown, until } = setUp(1);
    // Like a real engine, it never answers once it is stopped.
    parts.analyseGame.mockImplementationOnce(async (_, _game, options) => {
      options.finished.set("a board", {});
      return new Promise<GameAnalysis>(() => {});
    });
    checks.start([ACCOUNT], { found: FOUND });
    await vi.waitFor(() => expect(parts.analyseGame).toHaveBeenCalled());

    const goOn = checks.makeWay();
    const goOnToo = checks.makeWay();
    await vi.waitFor(() => expect(shutdown).toHaveBeenCalledTimes(1));
    goOn();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(parts.analyseGame).toHaveBeenCalledTimes(1);

    goOnToo();
    await until("done");
    const [first, again] = parts.analyseGame.mock.calls;
    expect(again[1]).toBe(first[1]);
    expect(again[2].finished.has("a board")).toBe(true);
    expect(checks.getState().checked).toBe(3);
  });

  it("can be stopped while it makes way", async () => {
    const { checks, parts } = setUp(1);
    checks.makeWay();
    checks.start([ACCOUNT], { found: FOUND });
    await vi.waitFor(() => expect(checks.getState().phase).toBe("checking"));
    checks.stop();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(parts.analyseGame).not.toHaveBeenCalled();
    expect(checks.getState().phase).toBe("idle");
  });

  it("doesn't try a game again that can't be read", async () => {
    const { checks, parts, phases, until } = setUp();
    vi.spyOn(console, "error").mockImplementation(() => {});
    parts.analyseGame.mockRejectedValueOnce(new Error("bad move"));
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    await new Promise((resolve) => setTimeout(resolve));
    const before = phases.length;
    checks.start([ACCOUNT]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(parts.analyseGame).toHaveBeenCalledTimes(3);
    expect(phases).toHaveLength(before);
  });
});

describe("the statistics during a big check", () => {
  const measured = async (items: { game: GameRecord }[]) =>
    new Map(items.map(({ game: { id } }) => [id, { gameId: id }]));

  /** With the games loaded, and every size that the statistics had. */
  const setUpBig = (count: number) => {
    const all = setUp();
    all.parts.measureGames.mockImplementation(measured as never);
    all.parts.loadGames.mockResolvedValue({
      status: "loaded",
      games: games(count),
      next: null,
    });
    const sizes: (number | undefined)[] = [];
    all.checks.watch(() => {
      const size = all.checks.getState().batch?.size;
      if (sizes.at(-1) !== size) sizes.push(size);
    });
    return { ...all, sizes };
  };

  it("come at 100 and 200 games, and then from all of them", async () => {
    const { checks, sizes, until } = setUpBig(250);
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(sizes).toEqual([100, 200, undefined]);
  });

  it("have no steps with 100 games or fewer", async () => {
    const { checks, sizes, until } = setUpBig(100);
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(sizes).toEqual([]);
  });

  it("carry on from the newest games that are checked", async () => {
    const { checks, analyses, phases, until } = setUpBig(250);
    for (const { id } of games(250).slice(-130)) {
      analyses.set(id, { gameId: id } as GameAnalysis);
    }
    const first: (GameId[] | undefined)[] = [];
    checks.watch(() => {
      if (checks.getState().phase !== "checking" || first.length) return;
      first.push([...(checks.getState().batch?.measures.keys() ?? [])]);
    });
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(phases).toContain("checking");
    // There from the start, without the ten games on the way to 200.
    expect(first[0]).toHaveLength(100);
    expect(first[0]).toContain("chesscom:250");
    expect(first[0]).not.toContain("chesscom:150");
  });

  it("stay the same when a few games are new", async () => {
    const { checks, analyses, sizes, until } = setUpBig(250);
    for (const { id } of games(247)) {
      analyses.set(id, { gameId: id } as GameAnalysis);
    }
    checks.start([ACCOUNT], { found: FOUND });
    await until("done");
    expect(sizes).toEqual([]);
  });

  it("stay the same when it starts again for a new game", async () => {
    const { checks, parts, sizes, until } = setUpBig(250);
    const { analyseGame } = parts;
    let isHeld = true;
    analyseGame.mockImplementation(async (_, { id }) => {
      if (isHeld && Number(id.split(":")[1]) < 130) await new Promise(() => {});
      return { gameId: id } as GameAnalysis;
    });
    checks.start([ACCOUNT], { found: FOUND });
    await vi.waitFor(() =>
      expect(checks.getState()).toMatchObject({
        checked: 121,
        batch: { size: 100 },
      })
    );
    const before = checks.getState().batch;
    const after = new Set<unknown>();
    checks.watch(() => {
      const { batch } = checks.getState();
      if (batch?.size !== 200) after.add(batch);
    });

    parts.loadGames.mockResolvedValue({
      status: "loaded",
      games: [...games(250), game(251)],
      next: null,
    });
    isHeld = false;
    checks.start([ACCOUNT], { refresh: true });
    await until("done");
    expect(checks.getState().toCheck).toBe(251);
    expect([...after]).toEqual([before, undefined]);
    expect(sizes).toEqual([100, 200, undefined]);
  });
});

describe("Get new games while others are being checked", () => {
  const startChecking = async () => {
    const all = setUp();
    const { checks, parts, until } = all;
    parts.loadGames.mockResolvedValue({
      status: "loaded",
      games: games(35),
      next: null,
    });
    // The first two are read, and then the engines are busy for good.
    const { analyseGame } = parts;
    const read = analyseGame.getMockImplementation()!;
    let left = 2;
    analyseGame.mockImplementation((...args) =>
      left-- > 0 ? read(...args) : new Promise(() => {})
    );
    checks.start([ACCOUNT], { found: FOUND });
    await until("checking");
    await vi.waitFor(() => expect(checks.getState().checked).toBe(2));
    return { ...all, read };
  };

  const setUpDone = async () => {
    const all = setUp();
    all.checks.start([ACCOUNT], { found: FOUND });
    await all.until("done");
    all.clock.now += 60 * 60 * 1000;
    return all;
  };

  it("checks a new one first, and keeps what is checked", async () => {
    const { checks, parts, saved, analyses, read, until } =
      await startChecking();
    parts.loadGames.mockResolvedValue({
      status: "loaded",
      games: [game(36)],
      next: null,
    });
    parts.analyseGame.mockClear();
    parts.analyseGame.mockImplementation(read);
    checks.start([ACCOUNT], { refresh: true });
    await until("done");

    expect(checks.getState().lastUpdate?.newGames).toBe(1);
    expect(saved.size).toBe(36);
    expect(analyses.size).toBe(36);
    expect(parts.analyseGame).toHaveBeenCalledTimes(34);
    expect(parts.analyseGame.mock.calls[0][1].id).toBe("chesscom:36");
  });

  it("doesn't disturb the checks when there is nothing new", async () => {
    const { checks, parts, shutdown } = await startChecking();
    const before = checks.getState().lastUpdate;
    checks.start([ACCOUNT], { refresh: true });
    await vi.waitFor(() =>
      expect(checks.getState().lastUpdate).not.toBe(before)
    );
    await Promise.resolve();
    expect(checks.getState()).toMatchObject({ phase: "checking", checked: 2 });
    expect(shutdown).not.toHaveBeenCalled();
    expect(parts.createEngine).toHaveBeenCalledTimes(2);
  });

  it("takes the place of a quiet update", async () => {
    const { checks, parts, until } = await setUpDone();
    let quiet: AbortSignal | undefined;
    parts.findPlayer.mockImplementationOnce(((...args: unknown[]) => {
      quiet = args[2] as AbortSignal;
      return new Promise(() => {});
    }) as never);
    checks.start([ACCOUNT]);
    await vi.waitFor(() => expect(quiet).toBeDefined());

    const before = checks.getState().lastUpdate;
    expect(checks.start([ACCOUNT], { refresh: true })).toBe(true);
    expect(quiet?.aborted).toBe(true);
    await vi.waitFor(() =>
      expect(checks.getState().lastUpdate).not.toBe(before)
    );
    await until("done");
  });

  it("says that it can't during the first download", async () => {
    const { checks, parts, until } = setUp();
    parts.loadGames.mockReturnValueOnce(new Promise(() => {}));
    checks.start([ACCOUNT], { found: FOUND });
    await until("collecting");
    expect(checks.start([ACCOUNT], { refresh: true })).toBe(false);
  });

  it("tells when something breaks while asking", async () => {
    const { checks, parts } = await startChecking();
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    parts.loadGames.mockRejectedValueOnce(new Error("Broken"));
    checks.start([ACCOUNT], { refresh: true });
    await vi.waitFor(() =>
      expect(checks.getState().updateFailed).toBeDefined()
    );
    expect(checks.getState().phase).toBe("checking");
  });

  it("names the time controls only when someone asks", async () => {
    const { checks, parts, saved, settings, clock, until } = setUp();
    parts.loadGames.mockResolvedValue({
      status: "loaded",
      games: [],
      next: null,
    });
    games(35).forEach((item) =>
      saved.set(item.id, { ...item, timeControl: "300+3" })
    );
    settings.set("collected:chesscom:ann", "2026-12-01T00:00:00.000Z");
    checks.start([ACCOUNT]);
    await until("done");
    expect(parts.loadGames.mock.calls[0][2].lookFurther.timeControls).toEqual(
      []
    );

    clock.now += 1;
    await vi.waitFor(() => {
      checks.start([ACCOUNT], { refresh: true });
      expect(
        parts.loadGames.mock.calls.at(-1)?.[2].lookFurther?.timeControls
      ).toEqual(["300+3"]);
    });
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

  it("collects each and checks the games of all together", async () => {
    const { checks, parts, saved, until } = setUp();
    answer(parts);
    checks.start([ACCOUNT, LICHESS]);
    await until("done");
    expect(saved.size).toBe(60);
    expect(checks.getState()).toMatchObject({
      collected: 60,
      toCheck: 60,
      checked: 60,
      lastUpdate: { newGames: 60, answered: true },
    });
    // The newest first, whichever account they are from.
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

describe("picking games", () => {
  const blitz = games(100, "blitz").map((item) => ({
    ...item,
    id: `chesscom:b${item.id}` as GameId,
  }));

  it("takes the kind played most, the newest first", () => {
    const picked = pickMainGames([...games(120), ...blitz]);
    expect(picked).toHaveLength(120);
    expect(picked.every((g) => g.timeClass === "rapid")).toBe(true);
    expect(picked[0].id).toBe("chesscom:120");
  });

  it("stops at 500", () => {
    expect(pickMainGames(games(700))).toHaveLength(500);
  });

  it("takes only a few of the other kinds", () => {
    const picked = pickOtherGames([...games(120), ...blitz]);
    expect(picked).toHaveLength(20);
    expect(picked.every((g) => g.timeClass === "blitz")).toBe(true);
  });

  it("goes by what was played lately, not most of the year", () => {
    const spring = games(500, "bullet").map((item) => ({
      ...item,
      endedAt: item.endedAt.replace("2026", "2025"),
    }));
    const lately = Array.from({ length: 60 }, (_, i) => game(600 + i));
    expect(pickMainGames([...spring, ...lately])[0].timeClass).toBe("rapid");
  });

  it("leaves out games against the computer", () => {
    expect(pickMainGames([{ ...game(1), source: "computer" }])).toEqual([]);
  });
});
