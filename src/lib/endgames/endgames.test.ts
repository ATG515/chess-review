import { Chess } from "chess.js";
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ENDGAME_TYPES,
  getEndgameSource,
  loadEndgames,
  type EndgamePosition,
  type EndgameWords,
} from "./index";

/** The board without the move counters, which is how notes are found. */
const board = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

const expectWords = ({ first, second, text }: EndgameWords, max: number) => {
  expect(first.length, first).toBeLessThanOrEqual(28);
  expect(second.length, second).toBeLessThanOrEqual(28);
  expect(text.length, text).toBeLessThanOrEqual(max);
  expect(second).toMatch(/\.$/);
  expect(text).toMatch(/^[^!]+\.$/);
};

it("lists every type there is a file for", () => {
  const files = readdirSync(path.join(import.meta.dirname, "positions"));
  expect(ENDGAME_TYPES.map(({ id }) => `${id}.json`).sort()).toEqual(
    files.sort()
  );
  for (const { name, text } of ENDGAME_TYPES) {
    expect(name.length).toBeLessThanOrEqual(24);
    expect(text.length).toBeLessThanOrEqual(90);
  }
});

it("gives every position its own id and board", () => {
  const all = ENDGAME_TYPES.flatMap(({ positions }) => positions);
  expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
  expect(new Set(all.map(({ fen }) => fen)).size).toBe(all.length);
});

const loaded = await Promise.all(
  ENDGAME_TYPES.map(async (type) => ({
    type,
    positions: await loadEndgames(type.id),
  }))
);

it.each(loaded)("says the same as the list: $type.id", (entry) => {
  const { type, positions } = entry;
  const byId = (a: { id: string }, b: { id: string }) =>
    a.id.localeCompare(b.id);
  expect(
    [...positions].sort(byId).map(({ id, name, fen, goal, difficulty }) => ({
      id,
      name,
      fen,
      goal,
      difficulty,
    }))
  ).toEqual([...type.positions].sort(byId));
  expect(positions.every((position) => position.type === type.id)).toBe(true);
  // The easy ones come first.
  const levels = type.positions.map(({ difficulty }) => difficulty);
  expect(levels).toEqual([...levels].sort());
});

const positions = loaded.flatMap((entry) => entry.positions);

/** The boards of the model line, starting with the first one. */
const boardsOf = ({ fen, line }: EndgamePosition) => {
  const chess = new Chess(fen);
  return [
    chess.fen(),
    ...line.map((san) => {
      expect(chess.move(san).san).toBe(san);
      return chess.fen();
    }),
  ];
};

describe.each(positions)("$id", (position) => {
  const { fen, side, goal, line, notes, steps, opponent } = position;

  it("starts with the player and reaches the goal", () => {
    expect(position.id).toMatch(/^[a-z0-9-]{1,60}$/);
    expect(new Chess(fen).turn()).toBe(side[0]);
    const end = new Chess(boardsOf(position).at(-1)!);
    expect(position.movesToGoal).toBe(Math.ceil(line.length / 2));
    if (goal === "draw") {
      expect(position.passAt).toBeUndefined();
      expect(position.holdFor).toBeGreaterThan(0);
      expect(end.isCheckmate()).toBe(false);
      return;
    }
    expect(position.holdFor).toBeUndefined();
    if (position.passAt === "mate") expect(end.isCheckmate()).toBe(true);
    if (position.passAt === "promotion") expect(line.at(-1)).toContain("=");
    if (position.passAt === "bare-king") {
      const theirs = end
        .board()
        .flat()
        .filter((piece) => piece && piece.color !== side[0]);
      expect(theirs).toHaveLength(1);
    }
  });

  it("is played against the right computer", () => {
    const long =
      goal === "win" ? position.movesToGoal > 16 : position.holdFor! > 20;
    expect(opponent.level).toBe(
      long || position.difficulty === 3 ? "expert" : "unbeatable"
    );
  });

  it("has steps that a move of the player completes, in order", () => {
    expect(steps.length).toBeGreaterThanOrEqual(2);
    expect(steps.length).toBeLessThanOrEqual(5);
    let last = 0;
    for (const { text, after } of steps) {
      expect(text.length, text).toBeLessThanOrEqual(38);
      expect(after).toBeGreaterThan(last);
      expect(after).toBeLessThanOrEqual(line.length);
      expect(after % 2).toBe(1);
      last = after;
    }
  });

  it("explains moves that can be played, and shows why mistakes fail", () => {
    const next = new Map(
      boardsOf(position).map((at, ply) => [board(at), line[ply]])
    );
    expect(notes.length).toBeGreaterThan(0);
    for (const note of notes) {
      expect(new Chess(note.fen).turn()).toBe(side[0]);
      expect(note.hint.length, note.hint).toBeLessThanOrEqual(100);
      expect(note.good.length).toBeGreaterThan(0);
      const move = next.get(board(note.fen));
      if (move) expect(note.good[0].san).toBe(move);
      for (const { san, say } of [...note.good, ...note.mistakes]) {
        expect(new Chess(note.fen).move(san).san).toBe(san);
        expectWords(say, 150);
      }
      for (const { san, punishedBy } of note.mistakes) {
        const chess = new Chess(note.fen);
        chess.move(san);
        for (const reply of punishedBy) {
          expect(chess.move(reply).san).toBe(reply);
        }
        if (!punishedBy.length) expect(chess.isStalemate()).toBe(true);
      }
    }
    expect(new Set(notes.map((note) => board(note.fen))).size).toBe(
      notes.length
    );
  });

  it("has words that fit, and names its source", () => {
    expect(position.name.length).toBeLessThanOrEqual(26);
    expect(opponent.why.length).toBeLessThanOrEqual(90);
    expectWords(position.idea, 130);
    expect(position.sources.length).toBeGreaterThan(0);
    for (const { source } of position.sources) getEndgameSource(source);
  });
});
