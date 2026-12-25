import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, Database, Query } from "./database";

const TABLES = ["games", "analyses", "progress_items"];

let db: Database;
let annaId: string;
let anna: Query;
let ben: Query;

const saveEverything = async (query: Query) => {
  await query(`insert into games (id, ended_at, data, changed_at)
    values ('chesscom:1', now(), '\\x01', now())`);
  await query(`insert into analyses (game_id, preset, version, data)
    values ('chesscom:1', 'quick', 1, '\\x02')`);
  await query(`insert into progress_items (kind, id, data, changed_at)
    values ('setting', 'sound', 'true', now())`);
};

beforeAll(async () => {
  db = await createDatabase();
  annaId = await db.addPlayer();
  anna = db.player(annaId);
  ben = db.player(await db.addPlayer());
  await saveEverything(anna);
});

afterAll(() => db.close());

describe("privacy", () => {
  it("covers every table", async () => {
    const tables = await db.admin<{ name: string; secured: boolean }>(
      `select relname as name, relrowsecurity as secured from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r'
       order by relname`
    );
    expect(tables).toEqual(
      // feedback.test.ts covers the last one.
      [...TABLES, "feedback"].sort().map((name) => ({ name, secured: true }))
    );
  });

  it.each(TABLES)("shows %s only to their owner", async (table) => {
    expect(await anna(`select * from ${table}`)).toHaveLength(1);
    expect(await ben(`select * from ${table}`)).toHaveLength(0);
  });

  it.each(TABLES)("keeps signed-out visitors out of %s", async (table) => {
    for (const sql of [
      `select * from ${table}`,
      `delete from ${table}`,
      `truncate ${table} cascade`,
    ]) {
      await expect(db.visitor(sql)).rejects.toThrow("permission denied");
    }
  });

  it.each(TABLES)("stops others changing or deleting %s", async (table) => {
    await ben(`update ${table} set synced_at = now()`);
    await ben(`delete from ${table}`);
    await expect(ben(`truncate ${table} cascade`)).rejects.toThrow(
      "permission denied"
    );
    expect(await anna(`select * from ${table}`)).toHaveLength(1);
  });

  it("stops anyone saving into someone else's account", async () => {
    await expect(
      ben(
        `insert into games (user_id, id, ended_at, data, changed_at)
         values ($1, 'chesscom:2', now(), '\\x01', now())`,
        [annaId]
      )
    ).rejects.toThrow("row-level security");
    await expect(
      ben(
        `insert into progress_items (user_id, kind, id, data, changed_at)
         values ($1, 'setting', 'x', '1', now())`,
        [annaId]
      )
    ).rejects.toThrow("row-level security");
    // Skipped without an error, so it doesn't say whether Anna has the game.
    await ben(
      `insert into analyses (user_id, game_id, preset, version, data)
       values ($1, 'chesscom:1', 'standard', 1, '\\x01')`,
      [annaId]
    );
    expect(await anna("select * from analyses")).toHaveLength(1);
  });

  it("stops players handing their rows to someone else", async () => {
    const cleo = db.player(await db.addPlayer());
    await saveEverything(cleo);
    await expect(
      cleo(
        `update progress_items
         set user_id = $1, id = 'gift', changed_at = clock_timestamp()`,
        [annaId]
      )
    ).rejects.toThrow("row-level security");
  });
});

describe("deleting your data", () => {
  it("removes the player and all their rows, and nobody else's", async () => {
    const danId = await db.addPlayer();
    const dan = db.player(danId);
    await saveEverything(dan);

    await dan("select delete_my_data()");

    expect(
      await db.admin("select id from auth.users where id = $1", [danId])
    ).toEqual([]);
    for (const table of TABLES) {
      expect(
        await db.admin(`select * from ${table} where user_id = $1`, [danId])
      ).toEqual([]);
      expect(await anna(`select * from ${table}`)).toHaveLength(1);
    }
  });

  it("does nothing for someone who isn't signed in", async () => {
    await expect(db.visitor("select delete_my_data()")).rejects.toThrow(
      "permission denied"
    );
    await expect(db.player("")("select delete_my_data()")).rejects.toThrow(
      "Not signed in"
    );
  });
});

describe("limits", () => {
  it("keeps each player's newest 1,000 games", async () => {
    const eva = db.player(await db.addPlayer());
    await eva(`insert into games (id, ended_at, data, changed_at)
      select 'pgn:' || n, '2026-01-01'::timestamptz + n * interval '1 hour',
        '\\x01', now()
      from generate_series(1, 1005) n`);

    expect(
      await eva(`select count(*)::int as games,
        bool_or(id = 'pgn:5') as fifth, bool_or(id = 'pgn:6') as sixth
        from games`)
    ).toEqual([{ games: 1000, fifth: false, sixth: true }]);
    expect(await anna("select * from games")).toHaveLength(1);
  });

  it("keeps linked accounts and settings when practice is trimmed", async () => {
    const finn = db.player(await db.addPlayer());
    await finn(`insert into progress_items (kind, id, data, changed_at)
      values ('account', 'chesscom:finn', '{}', '2020-01-01')`);
    await finn(`insert into progress_items (kind, id, data, changed_at)
      select 'practice', n::text, '{}', now() from generate_series(1, 2010) n`);

    expect(
      await finn(`select count(*)::int as items,
        bool_or(kind = 'account') as account from progress_items`)
    ).toEqual([{ items: 2000, account: true }]);
  });

  it("refuses oversized rows", async () => {
    await expect(
      anna(`insert into games (id, ended_at, data, changed_at)
        values ('pgn:big', now(), decode(repeat('00', 16385), 'hex'), now())`)
    ).rejects.toThrow("games_data_size");
  });
});
