import { expect, it, vi } from "vitest";
import type { GameAnalysis, GameId, GameRecord } from "@/core";
import type { GameMeasures } from "@/lib/stats";
import { rememberMeasures } from "./rememberMeasures";

const item = (number: number, analysedAt = "2026-12-22") => ({
  game: { id: `chesscom:${number}`, userSide: "white" } as GameRecord,
  analysis: { preset: "quick", version: 1, analysedAt } as GameAnalysis,
});

const SHAPE = "shape 1";

/** Each call is the app opened again in the same browser. */
const createBrowser = (notes = new Map<string, string>()) => {
  return (version?: string, shape = SHAPE) => {
    const measure = vi.fn(
      async (items: { game: GameRecord }[]) =>
        new Map<GameId, GameMeasures>(
          items.map(({ game }) => [
            game.id,
            { gameId: game.id, preset: version } as unknown as GameMeasures,
          ])
        )
    );
    const { measure: remembered, watch } = rememberMeasures(
      measure,
      {
        getNote: async (name) => notes.get(name),
        saveNote: async (name, value) => void notes.set(name, value),
      },
      () => (version ? { version, shape } : undefined)
    );
    const changed = vi.fn();
    watch(changed);
    /** Which version of the app each result is from. */
    const ask = async (...items: ReturnType<typeof item>[]) =>
      [...(await remembered(items)).values()].map(({ preset }) => preset);
    return { measure, remembered, changed, ask };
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

it("measures again after a new check", async () => {
  const open = createBrowser();
  await open("a").ask(item(1));
  const checkedAgain = open("a");
  await checkedAgain.ask(item(1, "2026-12-23"));
  expect(checkedAgain.measure).toHaveBeenCalledTimes(1);
});

it("gives the old results at once after a new way of measuring", async () => {
  const open = createBrowser();
  await open("a").ask(item(1), item(2), item(3));

  const updated = open("b");
  expect(await updated.ask(item(1), item(2), item(3))).toEqual(["a", "a", "a"]);
  await vi.waitFor(() => expect(updated.changed).toHaveBeenCalledOnce());
  expect(updated.changed.mock.calls[0][0]).toHaveLength(3);
  expect(await updated.ask(item(1), item(2), item(3))).toEqual(["b", "b", "b"]);
  expect(updated.measure).toHaveBeenCalledTimes(3);
  expect(await open("b").ask(item(1))).toEqual(["b"]);
});

it("doesn't use old results of another shape", async () => {
  const open = createBrowser();
  await open("a").ask(item(1));
  expect(await open("b", "shape 2").ask(item(1))).toEqual(["b"]);
});

it("tries once to renew a game that can't be measured any more", async () => {
  const open = createBrowser();
  await open("a").ask(item(1));
  const updated = open("b");
  updated.measure.mockResolvedValue(new Map());
  await updated.ask(item(1));
  expect(await updated.ask(item(1))).toEqual(["a"]);
  expect(updated.measure).toHaveBeenCalledTimes(1);
  expect(updated.changed).not.toHaveBeenCalled();
});

it("knows the shape of what was kept before shapes were", async () => {
  const source = ",white,quick,1,2026-12-22";
  const keep = (version: string) =>
    JSON.stringify({ stamp: version + source, measures: { preset: "old" } });
  const open = createBrowser(
    new Map([
      ["measures:chesscom:1", keep("e40be96a332caf8c")],
      ["measures:chesscom:2", keep("a-build-before-that")],
    ])
  );
  const { ask } = open("b", "2ec2c8b77766946e");
  expect((await ask(item(1), item(2))).sort()).toEqual(["b", "old"]);
});

it("keeps nothing without a version", async () => {
  const { measure, remembered } = createBrowser()();
  await remembered([item(1)]);
  await remembered([item(1)]);
  expect(measure).toHaveBeenCalledTimes(2);
});
