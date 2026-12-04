-- Helping the quieter members take a first step, and helping leaders notice who's missing.
--   1. Members can choose to share their daily Read together check marks.
--   2. Everyone is asked once whether they'd like to be on the prayer list.
--   3. A Saturday highlights email (its own email setting, on by default).
--   4. Leaders see members who haven't been around in two weeks, to check on them.

alter table public.profiles add column if not exists share_reading boolean not null default false;
alter table public.profiles add column if not exists pray_asked_at timestamptz;
alter table public.profiles add column if not exists last_seen_at timestamptz;
alter table public.email_prefs add column if not exists weekly_highlights boolean not null default true;

-- Who has checked off each day of a reading week, for people who chose to share.
create or replace function public.reading_day_readers(p_week uuid)
returns table (day text, user_id uuid)
language sql stable security definer set search_path = public as $$
  select d.day, d.user_id
  from public.reading_day_done d join public.profiles p on p.id = d.user_id
  where public.is_member() and d.week_id = p_week and p.share_reading and p.active
    and p.role in ('admin', 'pastor', 'leader', 'member')
  order by d.done_at
$$;
revoke all on function public.reading_day_readers(uuid) from public, anon;
grant execute on function public.reading_day_readers(uuid) to authenticated;

-- Members we haven't seen in 14 days (opened the portal, posted, reacted, checked off a
-- reading, or answered the daily question), for leaders to check on. Leaders only.
create or replace function public.quiet_members()
returns table (id uuid, full_name text, phone text, email text, last_active timestamptz)
language sql stable security definer set search_path = public as $$
  with seen as (
    select p.id, p.full_name, p.phone, p.email, greatest(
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
  )
  select s.id, s.full_name, s.phone, s.email, s.last_active from seen s
  where public.is_staff() and s.id <> auth.uid()
    and (s.last_active is null or s.last_active < now() - interval '14 days')
  order by s.last_active nulls first
$$;
revoke all on function public.quiet_members() from public, anon;
grant execute on function public.quiet_members() to authenticated;

-- Anyone who already turned every email off (or clicked unsubscribe) stays unsubscribed.
update public.email_prefs set weekly_highlights = false
where not (pastor_answers or weekly_reading or discussions or help_board or prayer_wall or gatherings or care
  or care_reminders or prayer_updates or post_replies);
