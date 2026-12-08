-- Renewed Strength: church wide challenges and devotionals from the pastor.
-- Reached only through api/fit.js with the service key, like the other fit_ tables.

-- A challenge counts one thing (workouts, active minutes, active days, wins beyond the scale, or pounds lost)
-- across everyone who joins, between two dates. Only the church total is shown, never one person's numbers.
create table if not exists public.fit_challenges (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null default '',
  metric text not null check (metric in ('workouts', 'minutes', 'days', 'wins', 'pounds')),
  goal int not null default 0 check (goal >= 0),
  start_date date not null,
  end_date date not null,
  created_by bigint references public.fit_users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists public.fit_challenge_members (
  challenge_id bigint not null references public.fit_challenges(id) on delete cascade,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index if not exists fit_challenge_members_user on public.fit_challenge_members (user_id);

create table if not exists public.fit_devotions (
  id bigint generated always as identity primary key,
  user_id bigint references public.fit_users(id) on delete set null,
  title text not null,
  body text not null default '',
  video text,
  created_at timestamptz not null default now()
);
create index if not exists fit_devotions_recent on public.fit_devotions (created_at desc);

do $$
declare t text;
begin
  foreach t in array array['fit_challenges', 'fit_challenge_members', 'fit_devotions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
