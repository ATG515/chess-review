-- Backups: lets one keyholder read everything, a page at a time, and nothing
-- else. supabase/backup/README.md explains who calls this and how to restore.

-- Holds only the key's SHA-256 hash, so reading it here opens nothing. While
-- this table is empty, backups are off.
create table private.backup_key (
  only_one boolean primary key default true check (only_one),
  hash bytea not null check (octet_length(hash) = 32)
);

-- `after` is the `next` of the page before. The last page has no `next`.
create function public.read_backup(
  key text, source text, after text[] default null
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  page_size constant integer := 200;
  first_id constant uuid := '00000000-0000-0000-0000-000000000000';
  from_id uuid := coalesce(after[1]::uuid, first_id);
  page jsonb;
begin
  if not exists (
    select from private.backup_key b
    where b.hash = sha256(convert_to(read_backup.key, 'UTF8'))
  ) then
    raise exception 'Wrong backup key' using errcode = '42501';
  end if;

  case source
    when 'players' then
      select jsonb_agg(to_jsonb(r)) into page from (
        -- No name or picture: a restored login doesn't need them.
        select u.id, u.email, u.created_at, (
          select i.provider_id from auth.identities i
          where i.user_id = u.id and i.provider = 'google' limit 1
        ) as google_id
        from auth.users u where u.id > from_id
        order by u.id limit page_size
      ) r;
    when 'games' then
      select jsonb_agg(to_jsonb(r)) into page from (
        select * from public.games g
        where (g.user_id, g.id) > (from_id, coalesce(after[2], ''))
        order by g.user_id, g.id limit page_size
      ) r;
    when 'analyses' then
      select jsonb_agg(to_jsonb(r)) into page from (
        select * from public.analyses a
        where (a.user_id, a.game_id, a.preset)
          > (from_id, coalesce(after[2], ''), coalesce(after[3], ''))
        order by a.user_id, a.game_id, a.preset limit page_size
      ) r;
    when 'progress_items' then
      select jsonb_agg(to_jsonb(r)) into page from (
        select * from public.progress_items p
        where (p.user_id, p.kind, p.id)
          > (from_id, coalesce(after[2], ''), coalesce(after[3], ''))
        order by p.user_id, p.kind, p.id limit page_size
      ) r;
    else
      raise exception 'Unknown source %', source using errcode = '22023';
  end case;

  return jsonb_build_object(
    'rows', coalesce(page, '[]'),
    'next', case when jsonb_array_length(page) = page_size then
      case source
        when 'players' then jsonb_build_array(page -> -1 -> 'id')
        when 'games' then
          jsonb_build_array(page -> -1 -> 'user_id', page -> -1 -> 'id')
        when 'analyses' then jsonb_build_array(
          page -> -1 -> 'user_id', page -> -1 -> 'game_id',
          page -> -1 -> 'preset')
        else jsonb_build_array(
          page -> -1 -> 'user_id', page -> -1 -> 'kind', page -> -1 -> 'id')
      end
    end
  );
end $$;

revoke all on function public.read_backup(text, text, text[])
  from public, authenticated;
grant execute on function public.read_backup(text, text, text[]) to anon;
