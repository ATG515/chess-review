import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const MIGRATIONS = path.join(import.meta.dirname, "../migrations");

/** The parts of a Supabase project that the migrations rely on. */
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (
    instance_id uuid, id uuid primary key, aud text, role text, email text,
    email_confirmed_at timestamptz, created_at timestamptz default now(),
    updated_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
    confirmation_token text, recovery_token text, email_change text,
    email_change_token_new text, email_change_token_current text,
    reauthentication_token text
  );
  create table auth.identities (
    provider text, provider_id text, identity_data jsonb,
    user_id uuid references auth.users (id) on delete cascade,
    created_at timestamptz, updated_at timestamptz,
    unique (provider_id, provider)
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.player', true), '')::uuid
  $$;
  create schema storage;
  create table storage.buckets (
    id text primary key, name text not null, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text, name text, unique (bucket_id, name)
  );
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated;
  grant usage on schema auth, public, storage to anon, authenticated;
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
    /** Runs a file of several statements with full rights. */
    run: (sql: string) => db.exec(sql),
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
