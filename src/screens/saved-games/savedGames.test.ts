import { describe, expect, it, vi } from "vitest";
import type { GameAnalysis, GameId, GameRecord } from "@/core";
import type { GameMeasures } from "@/lib/stats";
import { type SavedGames, watchSavedGames } from "./savedGames";

const ACCOUNT = { site: "chesscom", username: "Player" } as const;

const createStore = () => {
  const games = new Map<GameId, GameRecord>();
  const checked = new Set<GameId>();
  const listeners = new Set<(ids: GameId[]) => void>();
  return {
    listGames: vi.fn(async () => [...games.values()]),
    getGame: vi.fn(async (id: GameId) => games.get(id)),
    getAnalysis: vi.fn(async (id: GameId) =>
      checked.has(id) ? ({ gameId: id } as GameAnalysis) : undefined
    ),
    subscribe: (listener: (ids: GameId[]) => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    save: (number: number, { check = false, username = "player" } = {}) => {
      const id: GameId = `chesscom:${number}`;
      games.set(id, {
        id,
        source: "chesscom",
        account: { site: "chesscom", username },
      } as GameRecord);
      if (check) checked.add(id);
      return id;
    },
    remove: (id: GameId) => games.delete(id),
    tell: (ids: GameId[]) => listeners.forEach((listener) => listener(ids)),
  };
};

const measure = vi.fn(
  async (items: { game: GameRecord }[]) =>
    new Map(items.map(({ game }) => [game.id, {} as GameMeasures]))
);

const watch = (store: ReturnType<typeof createStore>) => {
  const seen: SavedGames[] = [];
  const stop = watchSavedGames(store, measure, [ACCOUNT], (saved) =>
    seen.push(saved)
  );
  return { seen, stop };
};

describe("watchSavedGames", () => {
  it("reads every game first, then only what changed", async () => {
    const store = createStore();
    const first = store.save(1, { check: true });
    const second = store.save(2);
    const { seen } = watch(store);
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    expect(seen[0].games).toHaveLength(2);
    expect([...seen[0].measures.keys()]).toEqual([first]);

    store.getAnalysis.mockClear();
    store.save(2, { check: true });
    store.tell([second]);
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    expect(store.getAnalysis).toHaveBeenCalledOnce();
    expect(store.listGames).toHaveBeenCalledOnce();
    expect(seen[1].measures.size).toBe(2);
  });

  it("doesn't miss a change that comes while it is reading", async () => {
    const store = createStore();
    const { seen } = watch(store);
    store.tell([store.save(1)]);
    store.tell([store.save(2)]);
    await vi.waitFor(() => expect(seen.at(-1)?.games).toHaveLength(2));
  });

  it("drops deleted games, and leaves out other accounts", async () => {
    const store = createStore();
    const id = store.save(1, { check: true });
    const { seen } = watch(store);
    await vi.waitFor(() => expect(seen).toHaveLength(1));

    store.remove(id);
    store.tell([id, store.save(2, { username: "someone-else" })]);
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    expect(seen[1].games).toEqual([]);
    expect(seen[1].measures.size).toBe(0);
  });

  it("reads everything again after a read that failed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const store = createStore();
    store.save(1);
    store.listGames.mockRejectedValueOnce(new Error("no answer"));
    const { seen } = watch(store);
    await vi.waitFor(() => expect(console.error).toHaveBeenCalled());

    store.tell([store.save(2)]);
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    expect(seen[0].games).toHaveLength(2);
  });

  it("reads games again that were measured in a new way", async () => {
    const store = createStore();
    const id = store.save(1, { check: true });
    let tell: (ids: GameId[]) => void = () => {};
    const seen: SavedGames[] = [];
    watchSavedGames(
      store,
      measure,
      [ACCOUNT],
      (saved) => seen.push(saved),
      (listener) => {
        tell = listener;
        return () => {};
      }
    );
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    tell([id]);
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    expect(seen[1].measures).not.toBe(seen[0].measures);
  });

  it("says nothing after it is stopped", async () => {
    const store = createStore();
    const { seen, stop } = watch(store);
    stop();
    store.tell([store.save(1)]);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(seen).toEqual([]);
  });
});
