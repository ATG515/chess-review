import type { GameId } from "@/core";
import type { AnalysisPreset } from "@/lib/engine/presets";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StoreName } from "./local";
import { packAnalysis, packGame, unpackAnalysis, unpackGame } from "./pack";
import {
  ItemKind,
  Json,
  StoredAnalysis,
  StoredGame,
  StoredItem,
} from "./types";

/** Which row, and which version of it. */
export type GameVersion = Pick<StoredGame, "id"> & { syncedAt: string };
export type AnalysisVersion = Pick<StoredAnalysis, "gameId" | "preset"> & {
  syncedAt: string;
};

/**
 * A player's progress in their account. Saving gives back the versions of the
 * rows that changed. A row is missing there if the account kept its own.
 */
export interface RemoteProgress {
  saveGames(games: StoredGame[]): Promise<GameVersion[]>;
  saveAnalyses(analyses: StoredAnalysis[]): Promise<AnalysisVersion[]>;
  saveItems(items: StoredItem[]): Promise<void>;

  /** What changed at or after `since`, oldest change first, up to a page. */
  changedGames(since?: string): Promise<GameVersion[]>;
  changedAnalyses(since?: string): Promise<AnalysisVersion[]>;
  changedItems(since?: string): Promise<StoredItem[]>;

  games(ids: GameId[]): Promise<StoredGame[]>;
  analyses(
    preset: AnalysisPreset,
    gameIds: GameId[]
  ): Promise<StoredAnalysis[]>;
}

/** Supabase returns at most this many rows at once. */
export const PAGE_SIZE = 1000;

/** The database refuses anything bigger. No normal game comes close. */
const MAX_BYTES = { games: 16_384, analyses: 32_768 };

const TABLES = {
  games: "games",
  analyses: "analyses",
  items: "progress_items",
} as const satisfies Record<StoreName, string>;

/** Postgres writes and reads bytes as "\x" followed by hexadecimal. */
export const toHex = (bytes: Uint8Array) => {
  let hex = "\\x";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return hex;
};

export const fromHex = (hex: string) =>
  Uint8Array.from({ length: hex.length / 2 - 1 }, (_, i) =>
    parseInt(hex.slice(2 + i * 2, 4 + i * 2), 16)
  );

const toIso = (time: number) => new Date(time).toISOString();

/** One at a time, so that the page can draw in between. */
const eachInTurn = async <T, R>(
  items: T[],
  convert: (item: T) => Promise<R | undefined>
) => {
  const results: R[] = [];
  for (const item of items) {
    const result = await convert(item);
    if (result !== undefined) results.push(result);
  }
  return results;
};

interface GameRow {
  id: GameId;
  ended_at: string;
  data: string | null;
  deleted: boolean;
  changed_at: string;
  synced_at: string;
}

interface AnalysisRow {
  game_id: GameId;
  preset: AnalysisPreset;
  version: number;
  data: string;
  synced_at: string;
}

interface ItemRow {
  kind: ItemKind;
  id: string;
  data: Json;
  deleted: boolean;
  changed_at: string;
  synced_at: string;
}

export class SupabaseProgress implements RemoteProgress {
  constructor(private readonly client: SupabaseClient) {}

  async saveGames(games: StoredGame[]) {
    const rows = await eachInTurn(games, async (stored) => {
      const data = stored.game && (await packGame(stored.game));
      if (data && data.length > MAX_BYTES.games) return undefined;
      return {
        id: stored.id,
        // A deleted game keeps only its id, so its date no longer matters.
        ended_at: stored.game?.endedAt ?? toIso(stored.changedAt),
        data: data ? toHex(data) : null,
        deleted: stored.deleted,
        changed_at: toIso(stored.changedAt),
      };
    });
    const saved = await this.upsert<GameRow>("games", rows, "id, synced_at");
    return saved.map((row) => ({ id: row.id, syncedAt: row.synced_at }));
  }

  async saveAnalyses(analyses: StoredAnalysis[]) {
    const rows = await eachInTurn(analyses, async (stored) => {
      const data = await packAnalysis(stored.analysis);
      if (data.length > MAX_BYTES.analyses) return undefined;
      return {
        game_id: stored.gameId,
        preset: stored.preset,
        version: stored.analysis.version,
        data: toHex(data),
      };
    });
    const saved = await this.upsert<AnalysisRow>(
      "analyses",
      rows,
      "game_id, preset, synced_at"
    );
    return saved.map(toAnalysisVersion);
  }

  async saveItems(items: StoredItem[]) {
    await this.upsert(
      "items",
      items.map((item) => ({
        kind: item.kind,
        id: item.id,
        data: item.data ?? null,
        deleted: item.deleted,
        changed_at: toIso(item.changedAt),
      })),
      "id"
    );
  }

  async changedGames(since?: string) {
    const rows = await this.changed<GameRow>("games", "id, synced_at", since);
    return rows.map((row) => ({ id: row.id, syncedAt: row.synced_at }));
  }

  async changedAnalyses(since?: string) {
    const rows = await this.changed<AnalysisRow>(
      "analyses",
      "game_id, preset, synced_at",
      since
    );
    return rows.map(toAnalysisVersion);
  }

  async changedItems(since?: string) {
    const rows = await this.changed<ItemRow>("items", "*", since);
    return rows.map((row): StoredItem => ({
      kind: row.kind,
      id: row.id,
      ...(!row.deleted && { data: row.data }),
      deleted: row.deleted,
      changedAt: Date.parse(row.changed_at),
      syncedAt: row.synced_at,
    }));
  }

  async games(ids: GameId[]) {
    const { data } = await this.client
      .from(TABLES.games)
      .select()
      .in("id", ids)
      .throwOnError();
    return eachInTurn(data as GameRow[], async (row): Promise<StoredGame> => ({
      id: row.id,
      ...(row.data && { game: await unpackGame(fromHex(row.data)) }),
      deleted: row.deleted,
      changedAt: Date.parse(row.changed_at),
      syncedAt: row.synced_at,
    }));
  }

  async analyses(preset: AnalysisPreset, gameIds: GameId[]) {
    const { data } = await this.client
      .from(TABLES.analyses)
      .select()
      .eq("preset", preset)
      .in("game_id", gameIds)
      .throwOnError();
    return eachInTurn(
      data as AnalysisRow[],
      async (row): Promise<StoredAnalysis> => ({
        gameId: row.game_id,
        preset: row.preset,
        analysis: await unpackAnalysis(fromHex(row.data)),
        syncedAt: row.synced_at,
      })
    );
  }

  private async upsert<Row>(store: StoreName, rows: object[], columns: string) {
    if (rows.length === 0) return [];
    const { data } = await this.client
      .from(TABLES[store])
      .upsert(rows)
      .select(columns)
      .throwOnError();
    return data as Row[];
  }

  private async changed<Row>(
    store: StoreName,
    columns: string,
    since = "-infinity"
  ) {
    const { data } = await this.client
      .from(TABLES[store])
      .select(columns)
      .gte("synced_at", since)
      .order("synced_at")
      .limit(PAGE_SIZE)
      .throwOnError();
    return data as Row[];
  }
}

const toAnalysisVersion = (row: AnalysisRow): AnalysisVersion => ({
  gameId: row.game_id,
  preset: row.preset,
  syncedAt: row.synced_at,
});
