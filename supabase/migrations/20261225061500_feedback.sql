-- Feedback: what people write to us from the app, with their screenshots.
--
-- Anyone may send it, logged in or not, and nobody can read it from the app.
-- The owner reads it in the Supabase dashboard: the text in the table
-- "feedback" and the pictures in the storage bucket "feedback", in a folder
-- named after the row's id. It isn't connected to an account.

create table public.feedback (
  -- Made by the app, so that sending again after an error adds nothing twice.
  id uuid primary key,
  created_at timestamptz not null default now(),
  message text not null,
  -- Only if they want a reply.
  email text,
  -- The kind of page, such as "/games/[id]", and the browser.
  page text not null,
  device text not null,
  -- How many pictures come with it.
  screenshots smallint not null,
  constraint feedback_message_size check (
    char_length(message) <= 4000 and message ~ '\S'
  ),
  constraint feedback_email_size check (char_length(email) between 3 and 254),
  constraint feedback_page_size check (char_length(page) <= 200),
  constraint feedback_device_size check (char_length(device) <= 500),
  constraint feedback_screenshots check (screenshots between 0 and 3)
);

create index feedback_created on public.feedback (created_at);

-- No policies: only the functions below reach it.
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create function public.send_feedback(
  id uuid, message text, email text, page text, device text,
  screenshots smallint
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- One at a time, so that many at once can't slip past the limits.
  perform pg_advisory_xact_lock(hashtext('send_feedback'));
  if exists (
    select from public.feedback f where f.id = send_feedback.id
  ) then
    return;
  end if;
  -- The free plan's space is shared with everyone's saved progress.
  if (
    select count(*) from public.feedback f
    where f.created_at > now() - interval '1 day'
  ) >= 100 or (select count(*) from public.feedback) >= 10000 then
    raise exception 'Too much feedback' using errcode = '54000';
  end if;
  insert into public.feedback (id, message, email, page, device, screenshots)
  values (
    send_feedback.id, send_feedback.message, send_feedback.email,
    send_feedback.page, send_feedback.device, send_feedback.screenshots
  );
end $$;

revoke all on function public.send_feedback(
  uuid, text, text, text, text, smallint
) from public, authenticated;
grant execute on function public.send_feedback(
  uuid, text, text, text, text, smallint
) to anon;

-- Screenshots -----------------------------------------------------------------

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
) values ('feedback', 'feedback', false, 512000, '{image/jpeg}');

-- A picture needs feedback sent in the last hour that says it is coming, so
-- "<id>/1.jpg" to "<id>/3.jpg" at most. All together they stay under 500 MB,
-- half of the free plan. After that, feedback arrives without its pictures.
create function public.can_add_feedback_screenshot(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select path ~ '^[0-9a-f-]{36}/[1-3]\.jpg$'
    and exists (
      select from public.feedback f
      where f.id::text = split_part(path, '/', 1)
        and f.created_at > now() - interval '1 hour'
        and left(split_part(path, '/', 2), 1) <= f.screenshots::text
    )
    and (
      select count(*) from storage.objects o where o.bucket_id = 'feedback'
    ) < 1000
$$;

revoke all on function public.can_add_feedback_screenshot(text)
  from public, authenticated;
grant execute on function public.can_add_feedback_screenshot(text) to anon;

create policy "Anyone can add a screenshot to feedback they just sent"
  on storage.objects for insert to anon
  with check (
    bucket_id = 'feedback' and public.can_add_feedback_screenshot(name)
  );
