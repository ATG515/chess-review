import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { AnalysedPosition, GameAnalysis, GameRecord } from "@/core";
import type { UciEngine } from "@/lib/engine/uciEngine";
import type { MoveToPractise } from "@/lib/stats";
import {
  describeDone,
  describeTask,
  outcomeOf,
  splitSentence,
} from "./describePractice";
import { bestAnswer, judge, toPracticeMove, toUci } from "./practiceMove";
import type { Attempt } from "./usePractice";

const noEngine = () => Promise.reject<UciEngine>(new Error("Not needed"));

const line = (
  whiteWinChance: number,
  ...moves: string[]
): AnalysedPosition => ({
  lines: [{ moves, depth: 12, cp: 0, whiteWinChance }],
});

/** 1. e4 e5 2. Qh5 Nc6 3. Qxe5+, which gives the queen for a pawn. */
const SANS = ["e4", "e5", "Qh5", "Nc6", "Qxe5+"];

const createMove = (bestMove = "f1c4") => {
  const chess = new Chess();
  SANS.forEach((san) => chess.move(san));
  const game: GameRecord = {
    id: "chesscom:1",
    source: "chesscom",
    userSide: "white",
    white: { name: "Ann", rating: 1000 },
    black: { name: "Bo", rating: 1100 },
    winner: "black",
    ending: "resignation",
    endedAt: "2026-12-21T12:00:00Z",
    timeClass: "rapid",
    timeControl: "600",
    rated: true,
    moves: SANS,
    finalFen: chess.fen(),
    pgn: "",
  };
  const analysis = {
    gameId: game.id,
    preset: "quick",
    version: 1,
    positions: [
      line(52, "e2e4"),
      line(52, "e7e5"),
      line(52, "g1f3"),
      line(50, "b8c6"),
      line(52, bestMove, "g7g6"),
      line(3, "c6e5"),
    ],
    moves: SANS.map((_, i) => ({
      ply: i + 1,
      quality: i === 4 ? "blunder" : "good",
    })),
  } as unknown as GameAnalysis;
  const wanted = { game, ply: 5, move: "Qxe5+" } as MoveToPractise;
  return toPracticeMove(wanted, analysis);
};

describe("a practice move", () => {
  it("sets the board before the mistake", () => {
    const move = createMove()!;
    expect(move).toMatchObject({
      side: "white",
      opponent: { name: "Bo", rating: 1100 },
      before: { from: "b8", to: "c6" },
      played: { uci: "h5e5", san: "Qxe5+" },
      best: { uci: "f1c4", san: "Bc4" },
    });
    expect(move.legalMoves.get("f1")).toContain("c4");
    expect(move.legalMoves.has("a8")).toBe(false);
  });

  it("is left out when the mistake was the best move", () => {
    expect(createMove("h5e5")).toBeUndefined();
  });

  it("knows the best move without the engine", async () => {
    const answer = await judge(createMove()!, "f1c4", noEngine);
    expect(answer).toMatchObject({ found: true, quality: "best", san: "Bc4" });
  });

  it("shows the reply when the same mistake is made again", async () => {
    const answer = await judge(createMove()!, "h5e5", noEngine);
    expect(answer).toMatchObject({
      found: false,
      quality: "blunder",
      arrows: [{ from: "c6", to: "e5", kind: "threat" }],
    });
    expect(answer.text).not.toContain("Bc4");
  });

  it("asks the engine about any other move", async () => {
    await expect(judge(createMove()!, "a2a3", noEngine)).rejects.toThrow();
  });

  it("only draws arrows a piece could follow", () => {
    const { fen, arrows } = bestAnswer(createMove()!, false);
    const chess = new Chess(fen);
    for (const { from, to } of arrows) {
      expect(chess.attackers(to, "w")).toContain(from);
    }
  });

  it("writes a promotion the engine's way", () => {
    expect(toUci({ from: "a7", to: "a8", promotion: "knight" })).toBe("a7a8n");
  });
});

describe("the words beside the board", () => {
  const ask: Attempt = { phase: "ask", wrongTries: 0 };
  const found: Attempt = {
    phase: "found",
    wrongTries: 0,
    answer: bestAnswer(createMove()!, true),
  };

  it("ask, and give a hint", () => {
    const move = createMove()!;
    expect(describeTask(move, ask)).toEqual({
      first: "You played Qxe5+.",
      second: "What is better?",
    });
    const hint = describeTask(move, { ...ask, hint: true });
    expect(hint.second).not.toBe("What is better?");
    expect(hint.second).not.toContain("Bc4");
  });

  it("break a sentence where it turns", () => {
    expect(splitSentence("Their pawn can take and become a queen.")).toEqual({
      first: "Their pawn can take",
      second: "and become a queen.",
    });
    expect(splitSentence("There is a stronger move.")).toEqual({
      first: "Not the best yet.",
      second: "There is a stronger move.",
    });
  });

  it("count how each move went", () => {
    expect(outcomeOf(found)).toBe("first-try");
    expect(outcomeOf({ ...found, wrongTries: 1 })).toBe("second-try");
    expect(outcomeOf({ ...found, wrongTries: 4 })).toBe("later-try");
    expect(outcomeOf(ask)).toBe("skipped");
    expect(describeDone([found, found, found]).first).toBe("All three found.");
    expect(describeDone([found, ask, found]).first).toBe("Two of three found.");
    expect(describeDone([ask]).first).toBe("None found yet.");
    const many = [...Array<Attempt>(14).fill(found), ask, ask, ask];
    expect(describeDone(many)).toEqual({
      first: "14 of 17 found.",
      second: "Try the last 3 again.",
    });
    expect(describeDone(many.slice(0, 14)).first).toBe("All 14 found.");
  });
});
