-- Saved progress: what a player keeps across devices.
--
-- The app writes to the browser first and syncs with these tables, so every
-- write here is an upsert that may arrive late, twice, or out of order. The
-- "merge" triggers decide what survives. src/lib/progress/merge.ts applies the
-- same rules in the browser, so change both together.

create schema if not exists private;
revoke all on schema private from public;

-- Games -----------------------------------------------------------------------

create table public.games (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  -- The app's GameId, such as "chesscom:188513616022".
  id text not null,
  ended_at timestamptz not null,
  -- A GameRecord packed by src/lib/progress/pack.ts. Empty once deleted.
  data bytea,
  deleted boolean not null default false,
  -- When the player added or deleted the game, by their own clock.
  changed_at timestamptz not null,
  -- When this row last changed here. Devices ask for rows newer than this.
  synced_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id),
  constraint games_id_size check (char_length(id) between 1 and 100),
  constraint games_data_size check (octet_length(data) <= 16384),
  constraint games_deleted_is_empty check (deleted = (data is null))
);

create index games_synced on public.games (user_id, synced_at);

-- Analysis --------------------------------------------------------------------

create table public.analyses (
  user_id uuid not null default auth.uid(),
  game_id text not null,
  -- A game can have one of each. The app never mixes presets in one number.
  preset text not null,
  version smallint not null,
  -- A GameAnalysis packed by src/lib/progress/pack.ts.
  data bytea not null,
  synced_at timestamptz not null default clock_timestamp(),
  primary key (user_id, game_id, preset),
  foreign key (user_id, game_id)
    references public.games (user_id, id) on delete cascade,
  constraint analyses_preset check (preset in ('quick', 'standard')),
  constraint analyses_data_size check (octet_length(data) <= 32768)
);

create index analyses_synced on public.analyses (user_id, synced_at);

-- Already compressed by the app, so Postgres shouldn't spend time trying.
alter table public.games alter column data set storage external;
alter table public.analyses alter column data set storage external;

-- Linked chess accounts, practice results and settings ------------------------

create table public.progress_items (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  kind text not null,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  changed_at timestamptz not null,
  synced_at timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, id),
  constraint progress_items_kind check (
    kind in ('account', 'practice', 'setting')
  ),
  constraint progress_items_id_size check (char_length(id) between 1 and 150),
  constraint progress_items_data_size check (octet_length(data::text) <= 8192),
  constraint progress_items_deleted_is_empty check (deleted = (data is null))
);

create index progress_items_synced on public.progress_items (user_id, synced_at);

-- Merging ---------------------------------------------------------------------

create function private.merge_game() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- A wrong clock must not be able to win every future merge.
  new.changed_at := least(new.changed_at, clock_timestamp());
  new.synced_at := clock_timestamp();
  if tg_op = 'INSERT' then
    return new;
  end if;

  if new.deleted <> old.deleted then
    if new.changed_at <= old.changed_at then
      return null;
    end if;
    if new.deleted then
      delete from public.analyses a
      where a.user_id = old.user_id and a.game_id = old.id;
    end if;
    return new;
  end if;

  new.changed_at := greatest(new.changed_at, old.changed_at);

  -- Skip writes that change nothing, so repeats cost no storage or download.
  if new.data is not distinct from old.data then
    return null;
  end if;
  return new;
end $$;

create trigger merge_game before insert or update on public.games
  for each row execute function private.merge_game();

create function private.merge_analysis() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.synced_at := clock_timestamp();
  -- Another device may have deleted the game, or it may be too old to keep.
  if not exists (
    select from public.games g
    where g.user_id = new.user_id and g.id = new.game_id and not g.deleted
  ) then
    return null;
  end if;
  -- The same version always gives the same analysis, so only newer ones matter.
  if tg_op = 'UPDATE' and new.version <= old.version then
    return null;
  end if;
  return new;
end $$;

create trigger merge_analysis before insert or update on public.analyses
  for each row execute function private.merge_analysis();

create function private.merge_progress_item() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.changed_at := least(new.changed_at, clock_timestamp());
  new.synced_at := clock_timestamp();
  if tg_op = 'UPDATE' and new.changed_at <= old.changed_at then
    return null;
  end if;
  return new;
end $$;

create trigger merge_progress_item before insert or update on public.progress_items
  for each row execute function private.merge_progress_item();

-- Limits ----------------------------------------------------------------------
-- The free plan stops accepting writes at 500 MB for everyone together, so one
-- account can't be allowed to fill it. Each keeps its newest rows.

create function private.keep_newest_games() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.games g
  using (
    select o.user_id, o.id, row_number() over (
      partition by o.user_id order by o.ended_at desc, o.id
    ) as place
    from public.games o
    where o.user_id in (select user_id from added)
  ) ranked
  where ranked.place > 1000
    and g.user_id = ranked.user_id and g.id = ranked.id;
  return null;
end $$;

create trigger keep_newest_games after insert on public.games
  referencing new table as added
  for each statement execute function private.keep_newest_games();

create function private.keep_newest_items() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.progress_items p
  using (
    select o.user_id, o.kind, o.id, row_number() over (
      -- Practice is the only kind that grows, so it is what gives way.
      partition by o.user_id
      order by (o.kind = 'practice'), o.changed_at desc, o.id
    ) as place
    from public.progress_items o
    where o.user_id in (select user_id from added)
  ) ranked
  where ranked.place > 2000 and p.user_id = ranked.user_id
    and p.kind = ranked.kind and p.id = ranked.id;
  return null;
end $$;

create trigger keep_newest_items after insert on public.progress_items
  referencing new table as added
  for each statement execute function private.keep_newest_items();

-- Privacy ---------------------------------------------------------------------
-- Signed-in players reach their own rows. Nobody else reaches any.

alter table public.games enable row level security;
alter table public.analyses enable row level security;
alter table public.progress_items enable row level security;

revoke all on public.games, public.analyses, public.progress_items
  from anon, authenticated;
grant select, insert, update, delete
  on public.games, public.analyses, public.progress_items to authenticated;

create policy "Players reach only their own games" on public.games
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Players reach only their own analysis" on public.analyses
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Players reach only their own items" on public.progress_items
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Deleting everything ---------------------------------------------------------

-- Removes the account itself, email included. Its rows above go with it.
-- It needs the owner's rights to reach auth.users, so it takes no arguments:
-- it can only ever delete the player who calls it.
create function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.delete_my_data() from public, anon;
grant execute on function public.delete_my_data() to authenticated;
