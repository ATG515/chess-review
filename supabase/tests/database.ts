import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const MIGRATIONS = path.join(import.meta.dirname, "../migrations");

/** The parts of a Supabase project that the migrations rely on. */
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.player', true), '')::uuid
  $$;
  grant usage on schema auth, public to anon, authenticated;
  -- What a new Supabase project allows when automatic table access is off.
  alter default privileges in schema public
    grant truncate, references, trigger, maintain on tables
    to anon, authenticated;
`;

export type Query = <T>(sql: string, params?: unknown[]) => Promise<T[]>;

/** A real Postgres, inside this process, with every migration applied. */
export const createDatabase = async () => {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(path.join(MIGRATIONS, file), "utf8"));
  }

  /** Runs queries the way Supabase does for a request from the app. */
  const as =
    (role: "anon" | "authenticated", player = ""): Query =>
    <T>(sql: string, params?: unknown[]) =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.player', $1, true)", [
          player,
        ]);
        await tx.exec(`set local role ${role}`);
        return (await tx.query<T>(sql, params)).rows;
      });

  return {
    /** With full rights, for checking what is really stored. */
    admin: async <T>(sql: string, params?: unknown[]) =>
      (await db.query<T>(sql, params)).rows,
    visitor: as("anon"),
    player: (id: string) => as("authenticated", id),
    addPlayer: async () => {
      const id = crypto.randomUUID();
      await db.query("insert into auth.users (id) values ($1)", [id]);
      return id;
    },
    close: () => db.close(),
  };
};

export type Database = Awaited<ReturnType<typeof createDatabase>>;
