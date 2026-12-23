-- Puts a backup back. README.md in this folder says when and how to use it.
--
-- It only adds what is missing or newer, so running it twice is safe and it
-- never takes a player's later progress away.
--
-- First load the backup file into a table with one row:
--   create table private.restore (backup jsonb not null);

begin;

-- Google knows a player by google_id, so the same login finds this account.
insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at, created_at,
  updated_at, raw_app_meta_data, raw_user_meta_data,
  -- Supabase's login can't read these when they are null.
  confirmation_token, recovery_token, email_change,
  email_change_token_new, email_change_token_current, reauthentication_token
)
select '00000000-0000-0000-0000-000000000000', p.id, 'authenticated',
  'authenticated', p.email, p.created_at, p.created_at, now(),
  '{"provider": "google", "providers": ["google"]}', '{}',
  '', '', '', '', '', ''
from private.restore r,
  jsonb_to_recordset(r.backup -> 'players')
    as p (id uuid, email text, created_at timestamptz)
on conflict do nothing;

insert into auth.identities (
  provider, provider_id, user_id, identity_data, created_at, updated_at
)
select 'google', p.google_id, p.id,
  jsonb_build_object(
    'sub', p.google_id, 'email', p.email, 'email_verified', true),
  p.created_at, now()
from private.restore r,
  jsonb_to_recordset(r.backup -> 'players')
    as p (id uuid, email text, created_at timestamptz, google_id text)
join auth.users u on u.id = p.id
where p.google_id is not null
on conflict do nothing;

-- The tables' own merge rules decide between two versions of a row.
insert into public.games
select g.* from private.restore r,
  jsonb_populate_recordset(null::public.games, r.backup -> 'games') g
join auth.users u on u.id = g.user_id
on conflict (user_id, id) do update set
  ended_at = excluded.ended_at, data = excluded.data,
  deleted = excluded.deleted, changed_at = excluded.changed_at
where excluded.changed_at > games.changed_at;

insert into public.analyses
select a.* from private.restore r,
  jsonb_populate_recordset(null::public.analyses, r.backup -> 'analyses') a
join auth.users u on u.id = a.user_id
on conflict (user_id, game_id, preset) do update set
  version = excluded.version, data = excluded.data;

insert into public.progress_items
select i.* from private.restore r,
  jsonb_populate_recordset(
    null::public.progress_items, r.backup -> 'progress_items') i
join auth.users u on u.id = i.user_id
on conflict (user_id, kind, id) do update set
  data = excluded.data, deleted = excluded.deleted,
  changed_at = excluded.changed_at;

commit;
