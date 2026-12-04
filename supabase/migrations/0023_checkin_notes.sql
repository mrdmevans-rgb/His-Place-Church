-- A personal note from the pastor to members who haven't been in the portal for two weeks.
-- At most two notes, a month apart. If they come back and later go quiet again, it starts over.

alter table public.profiles add column if not exists checkin_sent_at timestamptz;
alter table public.profiles add column if not exists checkin_count int not null default 0;
alter table public.email_prefs add column if not exists checkin_notes boolean not null default true;

-- Anyone who already turned every email off stays off.
update public.email_prefs set checkin_notes = false
where not (pastor_answers or weekly_reading or discussions or help_board or prayer_wall or gatherings or care
  or care_reminders or prayer_updates or post_replies or weekly_highlights);

-- Everyone who hasn't been around in p_days days (and joined at least that long ago).
-- Used by the server only. Leaders see the same people through quiet_members().
create or replace function public.quiet_people(p_days int default 14)
returns table (id uuid, full_name text, phone text, email text, role text, last_active timestamptz, checkin_sent_at timestamptz, checkin_count int)
language sql stable security definer set search_path = public as $$
  with seen as (
    select p.id, p.full_name, p.phone, p.email, p.role, p.created_at, p.checkin_sent_at, p.checkin_count, greatest(
      p.last_seen_at,
      (select u.last_sign_in_at from auth.users u where u.id = p.id),
      (select max(created_at) from public.reading_comments where author = p.id),
      (select max(created_at) from public.lesson_comments where author = p.id),
      (select max(created_at) from public.member_prayers where author = p.id),
      (select max(created_at) from public.comment_reactions where user_id = p.id),
      (select max(done_at) from public.reading_day_done where user_id = p.id),
      (select max(answered_at) from public.trivia_answers where user_id = p.id)
    ) as last_active
    from public.profiles p
    where p.active and p.role in ('admin', 'pastor', 'leader', 'member')
      and p.email not like '%@example.com'
      and p.created_at < now() - make_interval(days => p_days)
  )
  select s.id, s.full_name, s.phone, s.email, s.role, s.last_active, s.checkin_sent_at, s.checkin_count from seen s
  where s.last_active is null or s.last_active < now() - make_interval(days => p_days)
  order by s.last_active nulls first
$$;
revoke all on function public.quiet_people(int) from public, anon, authenticated;
grant execute on function public.quiet_people(int) to service_role;

-- The leaders' "Check on" list, now also showing when a note went out.
drop function if exists public.quiet_members();
create function public.quiet_members()
returns table (id uuid, full_name text, phone text, email text, last_active timestamptz, checkin_sent_at timestamptz)
language sql stable security definer set search_path = public as $$
  select q.id, q.full_name, q.phone, q.email, q.last_active, q.checkin_sent_at
  from public.quiet_people(14) q
  where public.is_staff() and q.id <> auth.uid()
$$;
revoke all on function public.quiet_members() from public, anon;
grant execute on function public.quiet_members() to authenticated;
