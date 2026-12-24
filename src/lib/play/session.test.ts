import { Square } from "chess.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GameRecord } from "@/core";
import type { MoveRequest } from "./computerPlayer";
import { PlaySession, PlaySessionOptions } from "./session";
import { NORMAL_START } from "./startPosition";
import { createBrowserStorage } from "./storage";
import type { PlaySettings } from "./types";

const WHITE: PlaySettings = {
  level: "evenMatch",
  side: "white",
  startFen: NORMAL_START,
};

const createMemory = (): Storage => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  } as Storage;
};

/** A session whose computer plays the given moves, in order. */
const setUp = (
  replies: (string | Error)[] = [],
  {
    memory = createMemory(),
    saveGames = vi.fn(async (games: GameRecord[]) => void games),
    ...options
  }: Partial<PlaySessionOptions> & {
    memory?: Storage;
    saveGames?: (games: GameRecord[]) => Promise<void>;
  } = {}
) => {
  const left = [...replies];
  const signals: (AbortSignal | undefined)[] = [];
  const computer = {
    prepare: vi.fn(async () => undefined),
    close: vi.fn(),
    chooseMove: vi.fn(async (request: MoveRequest, signal?: AbortSignal) => {
      void request;
      signals.push(signal);
      const reply = left.shift();
      if (reply instanceof Error) throw reply;
      // Without a reply left, the computer goes on thinking.
      return reply ?? new Promise<string>(() => undefined);
    }),
  };
  const session = new PlaySession({
    computer,
    storage: createBrowserStorage(() => memory),
    gameStore: { saveGames },
    minReplyMs: 500,
    ...options,
  });
  session.open();

  const move = (uci: string) =>
    session.move(
      uci.slice(0, 2) as Square,
      uci.slice(2, 4) as Square,
      (uci[4] as "q") || undefined
    );
  const reply = () => vi.advanceTimersByTimeAsync(500);
  const sans = () => session.getState().moves.map(({ san }) => san);

  return { session, computer, signals, memory, saveGames, move, reply, sans };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("taking turns", () => {
  it("shows the computer's move alone, and never before the shortest gap", async () => {
    const { session, move, sans } = setUp(["c7c5"]);
    session.start(WHITE);
    const lengths: number[] = [];
    session.subscribe(() => lengths.push(session.getState().moves.length));

    expect(move("e2e4")).toBe("played");
    expect(session.getState()).toMatchObject({
      phase: "computerTurn",
      canUndo: false,
    });
    expect(session.getState().legalMoves.size).toBe(0);

    await vi.advanceTimersByTimeAsync(499);
    expect(sans()).toEqual(["e4"]);

    await vi.advanceTimersByTimeAsync(1);
    expect(sans()).toEqual(["e4", "c5"]);
    expect(session.getState().phase).toBe("playerTurn");
    expect(session.getState().moves[1]).toMatchObject({
      by: "computer",
      side: "black",
      moveNumber: 1,
      from: "c7",
      to: "c5",
    });
    expect(lengths).toEqual([1, 2]);
  });

  it("lets the computer start when the player has Black", async () => {
    const { session, computer, reply, sans } = setUp(["e2e4"]);
    session.start({ ...WHITE, side: "black" });
    expect(session.getState().phase).toBe("computerTurn");

    await reply();
    expect(sans()).toEqual(["e4"]);
    expect(session.getState().canUndo).toBe(false);
    expect(computer.chooseMove.mock.calls[0][0]).toEqual({
      level: "evenMatch",
      startFen: NORMAL_START,
      moves: [],
    });
  });

  it("refuses moves that aren't legal or aren't the player's", async () => {
    const { session, move } = setUp();
    expect(move("e2e4")).toBe("illegal");

    session.start(WHITE);
    expect(move("e2e5")).toBe("illegal");
    expect(move("e7e5")).toBe("illegal");
    move("e2e4");
    expect(move("d2d4")).toBe("illegal");
  });

  it("lists every legal move, with castling, captures and promotion", () => {
    const { session } = setUp();
    session.start({
      ...WHITE,
      startFen: "1n2k3/P7/8/3pP3/8/8/8/R3K2R w KQ d6 0 1",
    });
    const { legalMoves } = session.getState();

    expect(legalMoves.get("a7")).toHaveLength(2);
    expect(legalMoves.get("e5")).toEqual(expect.arrayContaining(["d6", "e6"]));
    expect(legalMoves.get("e1")).toEqual(
      expect.arrayContaining(["c1", "g1", "d1", "f1"])
    );
  });

  it("asks which piece a pawn becomes, and uses the answer", () => {
    const { session, move } = setUp();
    session.start({ ...WHITE, startFen: "8/P6k/8/8/8/8/8/K7 w - - 0 1" });

    expect(move("a7a8")).toBe("needsPromotion");
    expect(session.getState().moves).toEqual([]);
    expect(move("a7a8n")).toBe("played");
    expect(session.getState().moves[0]).toMatchObject({
      san: "a8=N",
      promotion: "n",
    });
  });
});

describe("undo", () => {
  it("takes back the player's move and the reply, as often as wanted", async () => {
    const { session, move, reply, sans } = setUp(["e7e5", "b8c6", "g8f6"]);
    session.start(WHITE);
    move("e2e4");
    await reply();
    move("g1f3");
    await reply();

    expect(session.undo()).toBe(true);
    expect(sans()).toEqual(["e4", "e5"]);
    expect(session.undo()).toBe(true);
    expect(sans()).toEqual([]);
    expect(session.getState()).toMatchObject({
      fen: NORMAL_START,
      canUndo: false,
    });
    expect(session.undo()).toBe(false);

    move("d2d4");
    await reply();
    expect(sans()).toEqual(["d4", "Nf6"]);
  });

  it("keeps the computer's first move when the player has Black", async () => {
    const { session, move, reply, sans } = setUp(["e2e4", "g1f3"]);
    session.start({ ...WHITE, side: "black" });
    await reply();
    move("e7e5");
    await reply();

    session.undo();
    expect(sans()).toEqual(["e4"]);
    expect(session.getState().phase).toBe("playerTurn");
  });

  it("isn't possible while the computer thinks", () => {
    const { session, move } = setUp();
    session.start(WHITE);
    move("e2e4");
    expect(session.undo()).toBe(false);
  });
});

describe("the end of a game", () => {
  const loseQuickly = async (test: ReturnType<typeof setUp>) => {
    test.session.start(WHITE);
    test.move("f2f3");
    await test.reply();
    test.move("g2g4");
    await test.reply();
  };

  it("sends the game to Review games", async () => {
    const test = setUp(["e7e5", "d8h4"], {
      getPlayer: () => ({ name: "Ann", rating: 900 }),
    });
    await loseQuickly(test);

    expect(test.session.getState()).toMatchObject({
      phase: "over",
      outcome: { result: "loss", ending: "checkmate" },
      canUndo: false,
      saved: "yes",
    });
    expect(test.saveGames).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({
        id: test.session.getState().gameId,
        source: "computer",
        winner: "black",
        white: { name: "Ann", rating: 900 },
        moves: ["f3", "e5", "g4", "Qh4#"],
      }),
    ]);
  });

  it("can come from resigning while the computer thinks", async () => {
    const test = setUp();
    test.session.start(WHITE);
    test.move("e2e4");
    expect(test.session.resign()).toBe(true);
    await test.reply();

    expect(test.signals[0]?.aborted).toBe(true);
    expect(test.session.getState()).toMatchObject({
      phase: "over",
      outcome: { result: "loss", ending: "resignation" },
      saved: "yes",
    });
    expect(test.sans()).toEqual(["e4"]);
    expect(test.session.resign()).toBe(false);
  });

  it("doesn't keep a game the player never moved in", async () => {
    const test = setUp();
    test.session.start(WHITE);
    test.session.resign();
    await test.reply();

    expect(test.session.getState().saved).toBe("skipped");
    expect(test.saveGames).not.toHaveBeenCalled();
    test.session.leave();
    expect(test.session.getState().unfinished).toBeUndefined();
  });

  it("tries again after a failed save, without losing the game", async () => {
    let isOnline = false;
    const saveGames = vi.fn(async () => {
      if (!isOnline) throw new Error("offline");
    });
    const test = setUp(["e7e5", "d8h4"], { saveGames });
    await loseQuickly(test);
    expect(test.session.getState().saved).toBe("failed");

    isOnline = true;
    test.session.retry();
    await test.reply();
    expect(test.session.getState().saved).toBe("yes");
  });

  it("saves a game that couldn't be saved on the next visit", async () => {
    const memory = createMemory();
    const failing = setUp(["e7e5", "d8h4"], {
      memory,
      saveGames: async () => {
        throw new Error("offline");
      },
    });
    await loseQuickly(failing);
    // The next game must not push it out.
    failing.session.playAgain();

    const next = setUp([], { memory });
    await next.reply();
    expect(next.saveGames).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ ending: "checkmate" }),
    ]);

    const last = setUp([], { memory });
    await last.reply();
    expect(last.saveGames).not.toHaveBeenCalled();
  });

  it("starts again with the same choices and a fresh random side", async () => {
    const random = vi.fn().mockReturnValueOnce(0.1).mockReturnValueOnce(0.9);
    const { session } = setUp([], { random });
    session.start({ ...WHITE, side: "random", level: "tough" });
    const first = session.getState();
    session.resign();
    session.playAgain();
    const second = session.getState();

    expect([first.userSide, second.userSide]).toEqual(["white", "black"]);
    expect(second.settings).toEqual(first.settings);
    expect(second.gameId).not.toBe(first.gameId);
    expect(second.moves).toEqual([]);
  });
});

describe("resuming", () => {
  it("brings back an unfinished game after a reload", async () => {
    const memory = createMemory();
    const before = setUp(["c7c5"], { memory });
    before.session.start(WHITE);
    before.move("e2e4");
    await before.reply();
    const { fen, gameId } = before.session.getState();
    before.session.close();
    expect(before.computer.close).toHaveBeenCalled();

    const { session, sans, move } = setUp([], { memory });
    expect(session.getState()).toMatchObject({
      phase: "setup",
      unfinished: { level: "evenMatch", moveNumber: 2 },
    });
    expect(session.resume()).toBe(true);
    expect(session.getState()).toMatchObject({
      phase: "playerTurn",
      fen,
      gameId,
      canUndo: true,
    });
    expect(sans()).toEqual(["e4", "c5"]);
    expect(move("g1f3")).toBe("played");
  });

  it("lets the computer move if it was its turn", async () => {
    const memory = createMemory();
    const before = setUp([], { memory });
    before.session.start(WHITE);
    before.move("e2e4");
    before.session.close();

    const { session, reply, sans } = setUp(["e7e5"], { memory });
    session.resume();
    await reply();
    expect(sans()).toEqual(["e4", "e5"]);
  });

  it("ignores a late reply to a game that was left", async () => {
    const { session, move, reply, sans } = setUp(["e7e5"]);
    session.start(WHITE);
    move("e2e4");
    session.start(WHITE);
    await reply();
    expect(sans()).toEqual([]);
  });

  it("drops the unfinished game when a new one starts", () => {
    const { session, move } = setUp();
    session.start(WHITE);
    move("e2e4");
    session.leave();
    expect(session.getState().unfinished?.moveNumber).toBe(1);
    session.start({ ...WHITE, level: "beginner" });
    session.leave();
    expect(session.getState().unfinished?.level).toBe("beginner");
  });

  it.each([
    ["damaged text", "{oops"],
    ["an older shape", JSON.stringify({ version: 0, value: {} })],
    ["a move that isn't legal", (text: string) => text.replace("e2e4", "e2e5")],
    ["a missing part", (text: string) => text.replace("settings", "other")],
    ["an unknown level", (text: string) => text.replace("evenMatch", "gone")],
  ])("starts clean when the stored game has %s", (_, damage) => {
    const memory = createMemory();
    const before = setUp([], { memory });
    before.session.start(WHITE);
    before.move("e2e4");
    const key = "computer-game:current";
    memory.setItem(
      key,
      typeof damage === "string" ? damage : damage(memory.getItem(key)!)
    );

    const { session } = setUp([], { memory });
    expect(session.getState()).toMatchObject({ phase: "setup" });
    expect(session.getState().unfinished).toBeUndefined();
    expect(session.resume()).toBe(false);
  });

  it("plays on when the browser blocks storage", async () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    const test = setUp(["e7e5", "d8h4"], {
      storage: createBrowserStorage(blocked),
    });
    test.session.start(WHITE);
    test.move("f2f3");
    await test.reply();
    test.move("g2g4");
    await test.reply();
    expect(test.session.getState()).toMatchObject({
      phase: "over",
      saved: "yes",
    });
    expect(test.saveGames).toHaveBeenCalledOnce();
  });
});

describe("an engine that stops answering", () => {
  it("is reported, and can be tried again", async () => {
    const { session, move, reply, sans } = setUp([new Error("stuck"), "e7e5"]);
    session.start(WHITE);
    move("e2e4");
    await reply();
    expect(session.getState()).toMatchObject({
      phase: "computerTurn",
      computerFailed: true,
    });

    session.retry();
    expect(session.getState().computerFailed).toBe(false);
    await reply();
    expect(sans()).toEqual(["e4", "e5"]);
  });
});

describe("a time control", () => {
  const TIMED: PlaySettings = { ...WHITE, timeControl: "180+2" };
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  it("runs only on the player's turn and adds time for each move", async () => {
    const { session, move } = setUp(["c7c5"]);
    session.start(TIMED);
    expect(session.getState().clock).toMatchObject({ leftMs: 180_000 });
    expect(session.getState().clock?.runningSince).toBeDefined();

    await pass(10_000);
    move("e2e4");
    expect(session.getState().clock).toEqual({ leftMs: 172_000 });

    await pass(500);
    expect(session.getState().phase).toBe("playerTurn");
    expect(session.getState().clock).toEqual({
      leftMs: 172_000,
      runningSince: Date.now(),
    });
  });

  it("doesn't run while the computer thinks", async () => {
    const { session, move } = setUp();
    session.start(TIMED);
    move("e2e4");
    await pass(1_000_000);
    expect(session.getState().phase).toBe("computerTurn");
    expect(session.getState().clock).toEqual({ leftMs: 182_000 });
  });

  it("loses the game when it runs out", async () => {
    const { session, move, reply, saveGames } = setUp(["c7c5"]);
    session.start(TIMED);
    move("e2e4");
    await reply();
    await pass(181_999);
    expect(session.getState().phase).toBe("playerTurn");
    await pass(1);

    expect(session.getState()).toMatchObject({
      phase: "over",
      outcome: { result: "loss", ending: "time" },
      clock: { leftMs: 0 },
      saved: "yes",
    });
    expect(vi.mocked(saveGames).mock.calls[0][0][0]).toMatchObject({
      winner: "black",
      ending: "time",
      timeControl: "180+2",
      timeClass: "blitz",
    });
  });

  it("refuses a move that comes too late", () => {
    const { session, move } = setUp();
    session.start(TIMED);
    // The time passes without the timer getting a turn.
    vi.setSystemTime(Date.now() + 180_000);
    expect(move("e2e4")).toBe("illegal");
    expect(session.getState().outcome).toEqual({
      result: "loss",
      ending: "time",
    });
  });

  it("gains nothing from taking moves back", async () => {
    const { session, move, reply } = setUp(["c7c5", "c7c5"]);
    session.start(TIMED);
    move("e2e4");
    await reply();
    await pass(5_000);
    session.undo();
    await pass(1_000);
    move("d2d4");
    expect(session.getState().clock).toEqual({ leftMs: 176_000 });
  });

  it("waits with an unfinished game", async () => {
    const { session, memory } = setUp();
    session.start(TIMED);
    await pass(30_000);
    session.leave();
    expect(session.getState().unfinished?.secondsLeft).toBe(150);

    await pass(1_000_000);
    const later = setUp([], { memory }).session;
    later.resume();
    expect(later.getState()).toMatchObject({
      phase: "playerTurn",
      clock: { leftMs: 150_000 },
    });
  });

  it("is kept when the page is closed in the middle of a turn", async () => {
    const { session, memory } = setUp();
    session.start(TIMED);
    await pass(30_000);
    session.saveClock();
    expect(
      setUp([], { memory }).session.getState().unfinished?.secondsLeft
    ).toBe(150);
    // The page stayed open after all.
    await pass(10_000);
    session.leave();
    expect(session.getState().unfinished?.secondsLeft).toBe(140);
  });

  it("stops with the game, and starts afresh with the next", async () => {
    const { session } = setUp();
    session.start(TIMED);
    await pass(30_000);
    session.resign();
    expect(session.getState().clock).toEqual({ leftMs: 150_000 });
    await pass(1_000_000);
    expect(session.getState().outcome?.ending).toBe("resignation");

    session.playAgain();
    expect(session.getState().clock?.leftMs).toBe(180_000);
  });

  it("isn't there without one", async () => {
    const { session } = setUp();
    session.start(WHITE);
    await pass(10_000_000);
    expect(session.getState().phase).toBe("playerTurn");
    expect(session.getState().clock).toBeUndefined();
  });
});
