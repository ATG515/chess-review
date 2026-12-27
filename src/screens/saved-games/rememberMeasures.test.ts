import { expect, it, vi } from "vitest";
import type { GameAnalysis, GameId, GameRecord } from "@/core";
import type { GameMeasures } from "@/lib/stats";
import { rememberMeasures } from "./rememberMeasures";

const item = (number: number, analysedAt = "2026-12-22") => ({
  game: { id: `chesscom:${number}`, userSide: "white" } as GameRecord,
  analysis: { preset: "quick", version: 1, analysedAt } as GameAnalysis,
});

/** Each call is the app opened again in the same browser. */
const createBrowser = () => {
  const notes = new Map<string, string>();
  return (version?: string) => {
    const measure = vi.fn(
      async (items: { game: GameRecord }[]) =>
        new Map<GameId, GameMeasures>(
          items.map(({ game }) => [
            game.id,
            { gameId: game.id, accuracy: 80 } as GameMeasures,
          ])
        )
    );
    const remembered = rememberMeasures(
      measure,
      {
        getNote: async (name) => notes.get(name),
        saveNote: async (name, value) => void notes.set(name, value),
      },
      () => version
    );
    return { measure, remembered };
  };
};

it("measures each game once, also after opening the app again", async () => {
  const open = createBrowser();
  const first = open("a");
  const result = await first.remembered([item(1), item(2)]);
  await first.remembered([item(1), item(2)]);
  expect(first.measure).toHaveBeenCalledTimes(2);

  const second = open("a");
  expect(await second.remembered([item(1), item(2)])).toEqual(result);
  expect(second.measure).not.toHaveBeenCalled();

  await second.remembered([item(1), item(3)]);
  expect(second.measure.mock.calls).toEqual([[[item(3)]]]);
});

it("keeps what was measured before the app was closed", async () => {
  const open = createBrowser();
  const first = open("a");
  first.measure.mockImplementation(async ([{ game }]) =>
    game.id === item(2).game.id
      ? new Promise(() => {})
      : new Map([[game.id, { gameId: game.id } as GameMeasures]])
  );
  void first.remembered([item(1), item(2)]);
  await new Promise((resolve) => setTimeout(resolve, 10));

  const second = open("a");
  await second.remembered([item(1), item(2)]);
  expect(second.measure.mock.calls).toEqual([[[item(2)]]]);
});

it("measures again after a new check or a new way of measuring", async () => {
  const open = createBrowser();
  await open("a").remembered([item(1)]);

  const checkedAgain = open("a");
  await checkedAgain.remembered([item(1, "2026-12-23")]);
  expect(checkedAgain.measure).toHaveBeenCalledTimes(1);

  const newVersion = open("b");
  await newVersion.remembered([item(1, "2026-12-23")]);
  expect(newVersion.measure).toHaveBeenCalledTimes(1);
});

it("keeps nothing without a version", async () => {
  const { measure, remembered } = createBrowser()();
  await remembered([item(1)]);
  await remembered([item(1)]);
  expect(measure).toHaveBeenCalledTimes(2);
});
