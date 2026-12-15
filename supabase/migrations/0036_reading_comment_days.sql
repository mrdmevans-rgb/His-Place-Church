-- Read together: each comment can belong to one day's reading, so the
-- discussion can be split by day instead of one long chain.
alter table public.reading_comments add column if not exists day text
  check (day is null or length(day) between 1 and 20);

-- The day has to be one of that week's days. Replies always follow the
-- day of the comment they answer.
create or replace function public.reading_comment_day() returns trigger
language plpgsql security definer set search_path = public as $$
declare parent_day text;
begin
  if new.parent_id is not null then
    select day into parent_day from public.reading_comments where id = new.parent_id;
    new.day := parent_day;
  end if;
  if new.day is not null and not exists (
    select 1 from public.reading_weeks w, jsonb_array_elements(w.days) d
    where w.id = new.week_id and d->>'day' = new.day
  ) then raise exception 'That day is not part of this week''s reading'; end if;
  return new;
end $$;
revoke all on function public.reading_comment_day() from public, anon, authenticated;
drop trigger if exists reading_comments_zday on public.reading_comments;
-- Named to run after reading_comments_reply, which settles parent_id first.
create trigger reading_comments_zday before insert or update of parent_id, day on public.reading_comments
  for each row execute function public.reading_comment_day();

-- A reply moves with its conversation when the first comment changes day.
create or replace function public.reading_comment_day_follow() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.parent_id is null and new.day is distinct from old.day then
    update public.reading_comments set day = new.day where parent_id = new.id;
  end if;
  return null;
end $$;
revoke all on function public.reading_comment_day_follow() from public, anon, authenticated;
drop trigger if exists reading_comments_day_follow on public.reading_comments;
create trigger reading_comments_day_follow after update of day on public.reading_comments
  for each row execute function public.reading_comment_day_follow();

-- Existing comments: a first comment belongs to the reading for the weekday
-- it was posted (Eastern time). Weekend posts stay with the whole week.
update public.reading_comments c set day = d->>'day'
from public.reading_weeks w, jsonb_array_elements(w.days) d
where c.week_id = w.id and c.parent_id is null and c.day is null
  and d->>'day' = trim(to_char(c.created_at at time zone 'America/New_York', 'FMDay'));
update public.reading_comments r set day = p.day
from public.reading_comments p
where r.parent_id = p.id and r.day is distinct from p.day;
