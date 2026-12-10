-- Bible growth: tools to help the church study the Bible on their own.
--   1. Study journal: private notes from studying a passage (Observe, Meaning, Apply, Pray).
--   2. Verse of the week: one verse to memorize each week, with a "I've got it" check.
--   3. Sunday discussion questions: leaders add a few questions to a run sheet, and
--      members see them on the home page for the week after the sermon.
--   4. Bible check: a short private quiz people can retake to see their own growth.
--   5. The daily Bible question now follows the Read together plan when it can.
--   6. Email choice for the verse of the week (Monday morning email).

-- ---------------------------------------------------------------------
-- 1. Study journal. Only the person who wrote an entry can ever see it.
-- ---------------------------------------------------------------------
create table public.study_journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  passage text not null check (length(btrim(passage)) between 1 and 120),
  observe text not null default '' check (length(observe) <= 20000),
  meaning text not null default '' check (length(meaning) <= 20000),
  apply text not null default '' check (length(apply) <= 20000),
  prayer text not null default '' check (length(prayer) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_journal_user on public.study_journal (user_id, updated_at desc);
create trigger study_journal_touch before update on public.study_journal for each row execute function public.touch_updated_at();
alter table public.study_journal enable row level security;
create policy "study journal: own read" on public.study_journal for select to authenticated using (user_id = auth.uid());
create policy "study journal: own add" on public.study_journal for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "study journal: own edit" on public.study_journal for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "study journal: own delete" on public.study_journal for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 2. Verse of the week. Leaders add the verse (paste it from the NASB).
-- ---------------------------------------------------------------------
create table public.memory_verses (
  week_of date primary key check (extract(isodow from week_of) = 1), -- always a Monday
  reference text not null check (length(btrim(reference)) between 3 and 80),
  verse_text text not null check (length(btrim(verse_text)) between 5 and 1500),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.memory_verses enable row level security;
create policy "memory verses: member read" on public.memory_verses for select to authenticated using (public.is_member());
create policy "memory verses: staff add" on public.memory_verses for insert to authenticated with check (public.is_staff());
create policy "memory verses: staff edit" on public.memory_verses for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "memory verses: staff delete" on public.memory_verses for delete to authenticated using (public.is_staff());

create table public.memory_progress (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  week_of date not null references public.memory_verses (week_of) on delete cascade,
  learned_at timestamptz not null default now(),
  primary key (user_id, week_of)
);
alter table public.memory_progress enable row level security;
create policy "memory progress: own read" on public.memory_progress for select to authenticated using (user_id = auth.uid());
create policy "memory progress: own add" on public.memory_progress for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "memory progress: own delete" on public.memory_progress for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 3. Sunday discussion questions. One question per line on the run sheet.
-- ---------------------------------------------------------------------
alter table public.services add column if not exists discussion text not null default '' check (length(discussion) <= 3000);

-- The most recent service in the last 6 days that has discussion questions.
-- Members see only the title, passage, and questions, never the rest of the run sheet.
create or replace function public.sermon_followup()
returns table (service_date date, sermon_title text, scripture text, discussion text)
language sql stable security definer set search_path = public as $$
  select s.service_date, s.sermon_title, s.scripture, s.discussion
  from public.services s
  where public.is_member()
    and s.service_date <= (now() at time zone 'America/New_York')::date
    and s.service_date >= (now() at time zone 'America/New_York')::date - 6
    and btrim(s.discussion) <> ''
  order by s.service_date desc
  limit 1
$$;
revoke all on function public.sermon_followup() from public, anon;
grant execute on function public.sermon_followup() to authenticated;

-- ---------------------------------------------------------------------
-- 4. Bible check. Private: only the person who took it sees their results.
-- ---------------------------------------------------------------------
create table public.bible_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  score int not null check (score >= 0),
  total int not null check (total between 1 and 100 and score <= total),
  answers jsonb not null default '{}' check (pg_column_size(answers) <= 8000),
  taken_at timestamptz not null default now()
);
create index bible_checks_user on public.bible_checks (user_id, taken_at desc);
alter table public.bible_checks enable row level security;
create policy "bible checks: own read" on public.bible_checks for select to authenticated using (user_id = auth.uid());
create policy "bible checks: own add" on public.bible_checks for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "bible checks: own delete" on public.bible_checks for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 5. The daily Bible question follows the reading plan.
--    Each day's question is saved once, so everyone gets the same one.
--    Order of choice:
--      a. a question from the chapter in today's reading
--      b. a question from a book in this week's reading
--      c. otherwise, the question used least recently
--    A question isn't reused within 180 days by (a) or (b).
-- ---------------------------------------------------------------------
create table public.trivia_days (
  day date primary key,
  question_id bigint not null references public.trivia_questions (id) on delete cascade
);
alter table public.trivia_days enable row level security;
create policy "trivia days: pastoral read" on public.trivia_days for select to authenticated using (public.is_pastoral());

-- Keep today's question the same for anyone who already answered it before this change.
insert into public.trivia_days (day, question_id)
select distinct on (day) day, question_id from public.trivia_answers
where day = (now() at time zone 'America/New_York')::date
order by day, answered_at
on conflict do nothing;

-- "Genesis 12-13" -> (genesis, 12, 13). "Luke 1:39-80" -> (luke, 1, 1). "Psalms 23:1" -> (psalm, 23, 23).
create or replace function public.ref_parts(p_ref text, out book text, out ch1 int, out ch2 int)
language plpgsql immutable set search_path = public as $$
declare m text[];
begin
  m := regexp_match(btrim(coalesce(p_ref, '')), '^(.+?)\s+(\d+)(?:(:)\S*|-(\d+))?$');
  if m is null then return; end if;
  book := regexp_replace(lower(m[1]), '^psalms$', 'psalm');
  ch1 := m[2]::int;
  ch2 := case when m[3] is null and m[4] is not null then m[4]::int else ch1 end;
end $$;

create or replace function public.trivia_question_for(d date)
returns bigint
language plpgsql security definer set search_path = public as $$
declare
  qid bigint;
  wk date := d - (extract(isodow from d)::int - 1);
  dow int := extract(isodow from d)::int;
  r public.reading_weeks;
  today_ref text;
  t record;
begin
  select question_id into qid from public.trivia_days where day = d;
  if found then return qid; end if;

  select * into r from public.reading_weeks where week_of = wk;
  if found and dow <= 5 then today_ref := r.days -> (dow - 1) ->> 'passage'; end if;

  -- a. Today's chapter.
  if today_ref is not null then
    select * into t from public.ref_parts(today_ref);
    select q.id into qid from public.trivia_questions q, public.ref_parts(q.reference) p
    where q.active and p.book = t.book and p.ch1 between t.ch1 and t.ch2
      and not exists (select 1 from public.trivia_days x where x.question_id = q.id and x.day > d - 180)
    order by (select max(x.day) from public.trivia_days x where x.question_id = q.id) nulls first, q.sort_key
    limit 1;
  end if;

  -- b. Any book in this week's reading.
  if qid is null and r.week_of is not null then
    select q.id into qid from public.trivia_questions q, public.ref_parts(q.reference) p
    where q.active
      and p.book in (select (public.ref_parts(x ->> 'passage')).book from jsonb_array_elements(r.days) x)
      and not exists (select 1 from public.trivia_days x where x.question_id = q.id and x.day > d - 180)
    order by (select max(x.day) from public.trivia_days x where x.question_id = q.id) nulls first, q.sort_key
    limit 1;
  end if;

  -- c. The question used least recently.
  if qid is null then
    select q.id into qid from public.trivia_questions q
    where q.active
    order by (select max(x.day) from public.trivia_days x where x.question_id = q.id) nulls first, q.sort_key
    limit 1;
  end if;
  if qid is null then return null; end if;

  insert into public.trivia_days (day, question_id) values (d, qid) on conflict (day) do nothing;
  select question_id into qid from public.trivia_days where day = d;
  return qid;
end $$;
revoke all on function public.trivia_question_for(date) from public, anon, authenticated;
revoke all on function public.ref_parts(text) from public, anon;
grant execute on function public.ref_parts(text) to authenticated;

-- Today's question for the signed-in member. Includes the answer only if they've already answered.
-- No longer marked stable, since it may save today's pick.
create or replace function public.trivia_today()
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  d date := (now() at time zone 'America/New_York')::date;
  q public.trivia_questions;
  mine public.trivia_answers;
  r public.reading_weeks;
  out jsonb;
begin
  if not public.is_member() then return null; end if;
  select * into mine from public.trivia_answers where user_id = auth.uid() and day = d;
  if found then
    select * into q from public.trivia_questions where id = mine.question_id;
  else
    select * into q from public.trivia_questions where id = public.trivia_question_for(d);
    if not found then return null; end if;
  end if;
  -- Say so when the question comes from this week's reading.
  select * into r from public.reading_weeks where week_of = d - (extract(isodow from d)::int - 1);
  out := jsonb_build_object('day', d, 'id', q.id, 'question', q.question, 'choices', to_jsonb(q.choices), 'answered', mine.user_id is not null,
    'from_reading', r.week_of is not null and (public.ref_parts(q.reference)).book in (select (public.ref_parts(x ->> 'passage')).book from jsonb_array_elements(r.days) x));
  if mine.user_id is not null then
    out := out || jsonb_build_object(
      'my_choice', mine.choice, 'correct', mine.correct, 'answer', q.answer,
      'reference', q.reference, 'explanation', q.explanation,
      'today_count', (select count(*) from public.trivia_answers where day = d and question_id = q.id),
      'today_right', (select count(*) from public.trivia_answers where day = d and question_id = q.id and correct),
      'my_total', (select count(*) from public.trivia_answers where user_id = auth.uid()),
      'my_right', (select count(*) from public.trivia_answers where user_id = auth.uid() and correct));
  end if;
  return out;
end $$;
revoke all on function public.trivia_today() from public, anon;
grant execute on function public.trivia_today() to authenticated;

-- ---------------------------------------------------------------------
-- 6. Email choice: the verse of the week on Monday mornings. On by default,
--    except for people who turned every email off.
-- ---------------------------------------------------------------------
alter table public.email_prefs add column if not exists memory_verse boolean not null default true;
update public.email_prefs set memory_verse = false
where not (pastor_answers or weekly_reading or discussions or help_board or gatherings or care or care_reminders
  or prayer_updates or post_replies or weekly_highlights or checkin_notes or prayer_wall or announcements);
