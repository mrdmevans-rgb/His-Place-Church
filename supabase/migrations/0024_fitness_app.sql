-- Renewed Strength, the free fitness and accountability app at /fit.
-- Its accounts are separate from the church portal so anyone can use it without joining the portal.
-- Only the server (api/fit.js, using the service key) touches these tables. Row level security is on
-- with no policies, so the browser keys can't read or write them.

create table if not exists public.fit_users (
  id bigint generated always as identity primary key,
  username text not null unique,
  pass text not null,
  display text not null,
  share_workouts boolean not null default true,
  share_progress boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table if not exists public.fit_tokens (
  token text primary key,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.fit_groups (
  id bigint generated always as identity primary key,
  name text not null,
  code text not null unique,
  owner_id bigint references public.fit_users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.fit_members (
  group_id bigint not null references public.fit_groups(id) on delete cascade,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  weekly_goal int not null default 3,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists fit_members_user on public.fit_members(user_id);

create table if not exists public.fit_posts (
  id bigint generated always as identity primary key,
  group_id bigint not null references public.fit_groups(id) on delete cascade,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  kind text not null check (kind in ('checkin', 'note', 'milestone', 'prayer', 'joined', 'nudge')),
  body text not null default '',
  meta jsonb,
  created_at timestamptz not null default now()
);
create index if not exists fit_posts_group on public.fit_posts(group_id, id desc);
create index if not exists fit_posts_checkins on public.fit_posts(group_id, user_id, created_at) where kind = 'checkin';

create table if not exists public.fit_cheers (
  post_id bigint not null references public.fit_posts(id) on delete cascade,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  primary key (post_id, user_id)
);

create table if not exists public.fit_comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.fit_posts(id) on delete cascade,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists fit_comments_post on public.fit_comments(post_id);

create table if not exists public.fit_reports (
  id bigint generated always as identity primary key,
  post_id bigint,
  user_id bigint,
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.fit_nudges (
  from_id bigint not null references public.fit_users(id) on delete cascade,
  to_id bigint not null references public.fit_users(id) on delete cascade,
  group_id bigint not null references public.fit_groups(id) on delete cascade,
  day date not null default current_date,
  primary key (from_id, to_id, group_id, day)
);

create table if not exists public.fit_attempts (
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists fit_attempts_key on public.fit_attempts(key, created_at);

do $$
declare t text;
begin
  foreach t in array array['fit_users','fit_tokens','fit_groups','fit_members','fit_posts','fit_cheers','fit_comments','fit_reports','fit_nudges','fit_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
