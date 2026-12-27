import type { AnalysisPreset } from "@/lib/engine/presets";
import type { GameId } from "@/core";
import { DBSchema, IDBPDatabase, openDB } from "idb";
import { ItemKind, StoredAnalysis, StoredGame, StoredItem } from "./types";

// Records without `dirty` aren't in a `dirty` index, so it lists only the
// unsaved ones.
interface ProgressDatabase extends DBSchema {
  games: { key: GameId; value: StoredGame; indexes: { dirty: string } };
  analyses: {
    key: [GameId, AnalysisPreset];
    value: StoredAnalysis;
    indexes: { dirty: string };
  };
  items: {
    key: [ItemKind, string];
    value: StoredItem;
    indexes: { dirty: string };
  };
  meta: { key: string; value: string };
}

export type StoreName = "games" | "analyses" | "items";
type Key<S extends StoreName> = ProgressDatabase[S]["key"];
type Value<S extends StoreName> = ProgressDatabase[S]["value"];

const GAMES_PER_PIECE = 100;

const STORES = ["games", "analyses", "items"] as const;

const keyOf = {
  games: (game: StoredGame) => game.id,
  analyses: (entry: StoredAnalysis) => [entry.gameId, entry.preset],
  items: (item: StoredItem) => [item.kind, item.id],
} as { [S in StoreName]: (value: Value<S>) => Key<S> };

/**
 * Progress in this browser. The app always reads and writes here, signed in or
 * not, so it works offline and never waits for the network.
 */
export class LocalProgress {
  private constructor(private readonly db: IDBPDatabase<ProgressDatabase>) {}

  static async open(name = "chess-review-progress") {
    return new LocalProgress(
      await openDB<ProgressDatabase>(name, 1, {
        upgrade(db) {
          const games = db.createObjectStore("games", { keyPath: "id" });
          const analyses = db.createObjectStore("analyses", {
            keyPath: ["gameId", "preset"],
          });
          const items = db.createObjectStore("items", {
            keyPath: ["kind", "id"],
          });
          games.createIndex("dirty", "dirty");
          analyses.createIndex("dirty", "dirty");
          items.createIndex("dirty", "dirty");
          db.createObjectStore("meta");
        },
      })
    );
  }

  close() {
    this.db.close();
  }

  get<S extends StoreName>(
    store: S,
    key: Key<S>
  ): Promise<Value<S> | undefined> {
    return this.db.get(store, key);
  }

  /** In pieces, so that a year of games doesn't hold up the page. */
  async games() {
    const { store } = this.db.transaction("games");
    const games: StoredGame[] = [];
    for (;;) {
      const last = games.at(-1);
      const piece = await store.getAll(
        last && IDBKeyRange.lowerBound(last.id, true),
        GAMES_PER_PIECE
      );
      games.push(...piece);
      if (piece.length < GAMES_PER_PIECE) return games;
    }
  }

  /** All of a kind, or only those whose id begins with `prefix`. */
  items(kind: ItemKind, prefix = "") {
    return this.db.getAll(
      "items",
      IDBKeyRange.bound([kind, prefix], [kind, `${prefix}\uffff`])
    );
  }

  /**
   * Combines each incoming value with the one already here, in one step.
   * `combine` returns what to keep, or undefined to leave things as they are.
   * Returns the values that were written.
   */
  async merge<S extends StoreName>(
    store: S,
    incoming: Value<S>[],
    combine: (
      current: Value<S> | undefined,
      incoming: Value<S>
    ) => Value<S> | undefined
  ): Promise<Value<S>[]> {
    const tx = this.db.transaction(["games", "analyses", "items"], "readwrite");
    const written: Value<S>[] = [];

    await Promise.all([
      ...incoming.map(async (value) => {
        const current = await tx.objectStore(store).get(keyOf[store](value));
        const next = combine(current, value);
        if (!next || next === current) return;

        written.push(next);
        await tx.objectStore(store).put(next);
        if (store === "games" && (next as StoredGame).deleted) {
          const { id } = next as StoredGame;
          await tx
            .objectStore("analyses")
            .delete(IDBKeyRange.bound([id, ""], [id, "\uffff"]));
        }
      }),
      tx.done,
    ]);
    return written;
  }

  /** Like `merge`, for changes the player made: marks them as unsaved. */
  edit<S extends StoreName>(
    store: S,
    incoming: Value<S>[],
    combine: Parameters<typeof this.merge<S>>[2] = (_, value) => value
  ) {
    return this.merge(store, incoming, (current, value) => {
      const next = combine(current, value);
      return next && { ...next, dirty: crypto.randomUUID() };
    });
  }

  unsaved<S extends StoreName>(store: S): Promise<Value<S>[]> {
    return this.db.getAllFromIndex(store, "dirty");
  }

  async unsavedCount() {
    const counts = await Promise.all(
      STORES.map((store) => this.db.countFromIndex(store, "dirty"))
    );
    return counts.reduce((a, b) => a + b);
  }

  /** The account this progress belongs to. Undefined before signing in. */
  owner() {
    return this.db.get("meta", "owner");
  }

  /**
   * Gives this browser's progress to an account. Progress made without an
   * account moves into it. Progress left by another account is removed, so
   * that it can't leak into this one.
   */
  async claim(accountId: string) {
    const owner = await this.owner();
    if (owner === accountId) return;
    if (owner) await this.clear();
    await this.db.put("meta", accountId, "owner");
  }

  /** How far this browser has read the account's changes. */
  cursor(store: StoreName) {
    return this.db.get("meta", `cursor:${store}`);
  }

  async setCursor(store: StoreName, syncedAt: string) {
    await this.db.put("meta", syncedAt, `cursor:${store}`);
  }

  /** A small value that stays in this browser until it is cleared. */
  note(name: string) {
    return this.db.get("meta", `note:${name}`);
  }

  async setNote(name: string, value: string) {
    await this.db.put("meta", value, `note:${name}`);
  }

  async clear() {
    const tx = this.db.transaction([...STORES, "meta"], "readwrite");
    await Promise.all([
      ...[...STORES, "meta" as const].map((store) =>
        tx.objectStore(store).clear()
      ),
      tx.done,
    ]);
  }
}
