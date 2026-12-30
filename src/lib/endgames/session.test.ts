import { Chess } from "chess.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalysedPosition } from "@/core";
import { EndgameSession, type EndgameSessionOptions } from "./session";
import type { EndgamePosition } from "./types";

/** King and pawn: Kd5 and Ke5 are fine, and the pawn move lets the win go. */
const PAWN: EndgamePosition = {
  id: "test",
  type: "pawn",
  name: "Test",
  fen: "8/4k3/8/8/4K3/8/4P3/8 w - - 0 1",
  goal: "win",
  side: "white",
  passAt: "promotion",
  difficulty: 1,
  movesToGoal: 9,
  onlyMoves: 1,
  opponent: { level: "expert", why: "" },
  idea: { first: "", second: "", text: "" },
  sources: [],
  steps: [],
  line: [],
  notes: [
    {
      fen: "8/4k3/8/8/4K3/8/4P3/8 w - - 5 30",
      hint: "",
      good: [{ san: "Ke5", say: { first: "a", second: "b", text: "c" } }],
      mistakes: [
        {
          san: "e3",
          say: { first: "d", second: "e", text: "f" },
          punishedBy: ["Ke6"],
        },
      ],
    },
  ],
};

const reading = (whiteWinChance: number): AnalysedPosition => ({
  lines: [{ moves: ["e2e4"], depth: 20, whiteWinChance, cp: 0 }],
});

const setUp = (
  replies: string[],
  {
    chances = {},
    ...options
  }: Partial<EndgameSessionOptions> & {
    /** By the pieces on the board. All others are won. */
    chances?: Record<string, number | "fails">;
  } = {}
) => {
  const read = vi.fn(async (fen: string) => {
    const chance = chances[fen.split(" ")[0]] ?? 95;
    if (chance === "fails") throw new Error("No answer");
    return reading(chance);
  });
  const computer = {
    prepare: vi.fn(async () => undefined),
    chooseMove: vi.fn<EndgameSessionOptions["computer"]["chooseMove"]>(
      async () => {
        const reply = replies.shift();
        if (!reply) throw new Error("No reply");
        return reply;
      }
    ),
    close: vi.fn(),
  };
  const onChange = vi.fn();
  const onEnd = vi.fn();
  const session = new EndgameSession({
    position: PAWN,
    mode: "learn",
    computer,
    reader: { read, close: vi.fn() },
    onChange,
    onEnd,
    ...options,
  });
  session.open();
  const play = async (uci: string) => {
    session.play(uci);
    await vi.advanceTimersByTimeAsync(600);
  };
  const sans = () => session.getState().moves.map(({ san }) => san);
  return { session, computer, read, chances, onChange, onEnd, play, sans };
};

const piecesAfter = (...moves: string[]) => {
  const chess = new Chess(PAWN.fen);
  moves.forEach((uci) => chess.move(uci));
  return chess.fen().split(" ")[0];
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("learning", () => {
  it("answers a good move, at full strength", async () => {
    const { session, computer, play, sans } = setUp(["e7d7"]);
    await play("e4e5");
    expect(sans()).toEqual(["Ke5", "Kd7"]);
    expect(session.getState()).toMatchObject({
      phase: "player",
      verdicts: { 1: { kind: "good", note: { san: "Ke5" } } },
    });
    expect(computer.chooseMove.mock.calls[0][0]).toMatchObject({
      level: "unbeatable",
      moves: ["e4e5"],
    });
  });

  it("stops at a mistake, and goes on once it is taken back", async () => {
    const { session, computer, play, sans } = setUp(["e7d7"]);
    await play("e2e3");
    expect(session.getState()).toMatchObject({
      phase: "stopped",
      verdicts: { 1: { kind: "mistake", note: { san: "e3" } } },
    });
    expect(computer.chooseMove).not.toHaveBeenCalled();

    session.help("best");
    expect(session.getState()).toMatchObject({
      phase: "player",
      moves: [],
      verdicts: {},
      help: "best",
    });
    await play("e4e5");
    expect(sans()).toEqual(["Ke5", "Kd7"]);
    expect(session.getState().help).toBeUndefined();
  });

  it("asks the engine about moves without a note", async () => {
    const { session, play } = setUp(["e7e6"], {
      chances: { [piecesAfter("e4d4")]: 50 },
    });
    await play("e4d4");
    expect(session.getState()).toMatchObject({
      phase: "stopped",
      verdicts: { 1: { kind: "mistake" } },
    });
    session.goBackTo(0);
    await play("e4d5");
    expect(session.getState().verdicts).toEqual({ 1: { kind: "good" } });
  });

  it("notices a board that was there before", async () => {
    const { session, play } = setUp(["e7d7", "d7e7", "e7d7"]);
    await play("e4d5");
    await play("d5e4");
    // The same squares as at the start, but with the other side to move.
    expect(session.getState().verdicts[3]).toEqual({ kind: "good" });
    await play("e4d5");
    expect(session.getState().verdicts[5]).toEqual({ kind: "detour" });
  });

  it("drops an answer that comes after a move was taken back", async () => {
    const { session, play, sans } = setUp(["e7d7", "e7f7"]);
    session.play("e4e5");
    await vi.advanceTimersByTimeAsync(100);
    session.goBackTo(0);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(sans()).toEqual([]);
    await play("e4d5");
    expect(sans()).toEqual(["Kd5", "Kf7"]);
  });

  it("keeps the moves when the engine doesn't answer", async () => {
    const chances: Record<string, "fails"> = {
      [piecesAfter("e4d5")]: "fails",
    };
    const { session, play, sans } = setUp(["e7d7"], { chances });
    await play("e4d5");
    expect(session.getState()).toMatchObject({
      phase: "judging",
      failed: true,
    });
    delete chances[piecesAfter("e4d5")];
    session.retry();
    await vi.advanceTimersByTimeAsync(600);
    expect(session.getState().failed).toBe(false);
    expect(sans()).toEqual(["Kd5", "Kd7"]);
  });
});

describe("the end", () => {
  const nearly = { ...PAWN, fen: "8/4P1k1/8/8/8/8/8/K7 w - - 0 1", notes: [] };
  const queened = "4Q3/6k1/8/8/8/8/8/K7";

  it("is reached with a new queen that is safe", async () => {
    const { session, onEnd, play } = setUp([], { position: nearly });
    await play("e7e8q");
    expect(session.getState()).toMatchObject({
      phase: "over",
      end: { passed: true, how: "promotion" },
    });
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it("isn't reached when the win is gone", async () => {
    const { session, play } = setUp(["g7f6"], {
      position: nearly,
      mode: "test",
      chances: { [queened]: 50 },
    });
    await play("e7e8q");
    expect(session.getState().phase).toBe("player");
  });

  it("comes with the draw for someone who had to win", async () => {
    const position = {
      ...PAWN,
      fen: "7k/8/5K2/8/8/8/8/5Q2 w - - 0 1",
      passAt: "mate" as const,
      notes: [],
    };
    const { session, play } = setUp([], { position, mode: "test" });
    await play("f1g2");
    expect(session.getState()).toMatchObject({ failed: true });
    const end = setUp([], { position, mode: "test" });
    await end.play("f1f5");
    end.session.resign();
    expect(end.session.getState().end).toEqual({
      passed: false,
      how: "resigned",
    });
  });

  it("holds a draw for the moves that were asked", async () => {
    const position = {
      ...PAWN,
      goal: "draw" as const,
      passAt: undefined,
      holdFor: 2,
      notes: [],
    };
    const { session, play } = setUp(["e7d7", "d7e7"], { position });
    await play("e4d5");
    expect(session.getState().phase).toBe("player");
    await play("d5e5");
    expect(session.getState().end).toEqual({ passed: true, how: "held" });
  });
});

describe("a test", () => {
  it("says nothing until it is over, then finds the slip", async () => {
    const { session, computer, play } = setUp(["e7d7", "d7e7"], {
      mode: "test",
    });
    await play("e4e5");
    await play("e2e3");
    expect(session.getState()).toMatchObject({ phase: "player", verdicts: {} });
    expect(computer.chooseMove.mock.calls[0][0]).toMatchObject({
      level: "expert",
    });

    const slipped = setUp(["e7e6"], { mode: "test" });
    await slipped.play("e2e3");
    slipped.session.resign();
    await vi.advanceTimersByTimeAsync(10);
    expect(slipped.session.getState()).toMatchObject({
      slip: 1,
      verdicts: { 1: { kind: "mistake", note: { san: "e3" } } },
    });
  });

  it("goes on where it was left, with the computer to move", async () => {
    const { session, onChange, sans } = setUp(["e7d7"], {
      mode: "test",
      moves: ["e4e5"],
    });
    expect(session.getState().phase).toBe("computer");
    await vi.advanceTimersByTimeAsync(600);
    expect(sans()).toEqual(["Ke5", "Kd7"]);
    expect(onChange).toHaveBeenLastCalledWith(["e4e5", "e7d7"], false);
  });

  it("starts from the beginning when the saved moves don't fit", () => {
    const { sans } = setUp([], { mode: "test", moves: ["a1a8"] });
    expect(sans()).toEqual([]);
  });
});
