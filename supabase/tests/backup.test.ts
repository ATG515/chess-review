import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, Database } from "./database";

const KEY = "a key only for this test";
const SOURCES = ["players", "games", "analyses", "progress_items"];
const RESTORE = readFileSync(
  path.join(import.meta.dirname, "../backup/restore.sql"),
  "utf8"
);
const CONTENTS = {
  players: `select id, email from auth.users order by id`,
  logins: `select user_id, provider, provider_id from auth.identities
    order by user_id`,
  games: `select user_id, id, data, deleted, changed_at from games
    order by user_id, id`,
  analyses: `select user_id, game_id, preset, version, data from analyses
    order by user_id, game_id, preset`,
  items: `select user_id, kind, id, data, changed_at from progress_items
    order by user_id, kind, id`,
};

type Page = { rows: object[]; next: string[] | null };

let db: Database;
let annaId: string;

const readPage = async (key: string, source: string, after?: string[] | null) =>
  (
    await db.visitor<{ page: Page }>(
      `select read_backup($1, $2, $3::text[]) as page`,
      [key, source, after ?? null]
    )
  )[0].page;

/** The way supabase/backup/backup.gs reads. */
const readBackup = async () => {
  const backup: Record<string, object[]> = {};
  for (const source of SOURCES) {
    backup[source] = [];
    let after: string[] | null = null;
    do {
      const page: Page = await readPage(KEY, source, after);
      backup[source].push(...page.rows);
      after = page.next;
    } while (after);
  }
  return backup;
};

const contentsOf = async (database: Database) =>
  Object.fromEntries(
    await Promise.all(
      Object.entries(CONTENTS).map(
        async ([name, sql]) => [name, await database.admin(sql)] as const
      )
    )
  );

const restore = async (database: Database, backup: object) => {
  await database.run(`create table private.restore (backup jsonb not null)`);
  await database.admin(`insert into private.restore values ($1::jsonb)`, [
    JSON.stringify(backup),
  ]);
  await database.run(RESTORE);
  await database.run(`drop table private.restore`);
};

beforeAll(async () => {
  db = await createDatabase();
  annaId = await db.addPlayer();
  await db.admin(`update auth.users set email = 'ann@example.com'`);
  await db.admin(
    `insert into auth.identities (provider, provider_id, user_id)
     values ('google', '123', $1)`,
    [annaId]
  );
  await db.addPlayer();
  // More than two pages, and an exact number of pages for the analyses.
  await db.admin(`insert into games (user_id, id, ended_at, data, changed_at)
    select u.id, 'chesscom:' || n, now(), '\\x0102', now() - interval '1 day'
    from auth.users u, generate_series(1, 225) n`);
  await db.admin(`insert into analyses (user_id, game_id, preset, version, data)
    select user_id, id, 'quick', 1, '\\x03' from games
    order by user_id, id limit 400`);
  await db.admin(`insert into progress_items
      (user_id, kind, id, data, changed_at)
    select id, 'setting', 'sound', 'true', now() - interval '1 day'
    from auth.users`);
}, 60_000);

afterAll(() => db.close());

describe("read_backup", () => {
  it("is off until the database has a key", async () => {
    await expect(readPage(KEY, "games")).rejects.toThrow("Wrong backup key");
    await db.admin(
      `insert into private.backup_key (hash)
       values (sha256(convert_to($1, 'UTF8')))`,
      [KEY]
    );
    expect((await readPage(KEY, "games")).rows).toHaveLength(200);
  });

  it.each(["", "wrong", KEY.toUpperCase()])(
    "refuses the key %j",
    async (key) => {
      await expect(readPage(key, "players")).rejects.toThrow(
        "Wrong backup key"
      );
    }
  );

  it("refuses players and hides the hash", async () => {
    const anna = db.player(annaId);
    await expect(anna(`select read_backup('x', 'games')`)).rejects.toThrow(
      "permission denied"
    );
    for (const query of [anna, db.visitor]) {
      await expect(query(`select * from private.backup_key`)).rejects.toThrow(
        "permission denied"
      );
    }
  });

  it("reads every row once", async () => {
    const backup = await readBackup();
    expect(SOURCES.map((source) => backup[source].length)).toEqual([
      2, 450, 400, 2,
    ]);
    expect(new Set(backup.games.map((row) => JSON.stringify(row))).size).toBe(
      450
    );
  });
});

describe("restore.sql", () => {
  it("rebuilds everything in an empty database", async () => {
    const empty = await createDatabase();
    await restore(empty, await readBackup());
    expect(await contentsOf(empty)).toEqual(await contentsOf(db));
    await empty.close();
  }, 60_000);

  it("brings back what was lost and keeps what is newer", async () => {
    const backup = await readBackup();
    await db.admin(`delete from games where id = 'chesscom:7'`);
    await db.admin(
      `update progress_items
      set data = 'false', changed_at = now() where user_id = $1`,
      [annaId]
    );
    await restore(db, backup);
    expect(await db.admin(`select id from games`)).toHaveLength(450);
    expect(
      await db.admin(`select data from progress_items where user_id = $1`, [
        annaId,
      ])
    ).toEqual([{ data: false }]);
  }, 60_000);
});
