-- Renewed Strength: accountability partners, a community forum, and phone reminders.
-- Everything here is reached only through api/fit.js with the service key. The browser never touches these tables.

alter table public.fit_users add column if not exists is_admin boolean not null default false;
alter table public.fit_users add column if not exists suspended boolean not null default false;
alter table public.fit_users add column if not exists tz text;
alter table public.fit_users add column if not exists stats jsonb;
alter table public.fit_users add column if not exists push_prefs jsonb;
-- New accounts wait for an admin. Pending people can still sync their own plan, but can't use partners, the forum, or groups.
-- Anyone who signed up before this change is treated as already approved.
alter table public.fit_users add column if not exists status text not null default 'approved';
alter table public.fit_users alter column status set default 'pending';
alter table public.fit_users add column if not exists signup_note text;
do $$ begin
  alter table public.fit_users add constraint fit_users_status_check check (status in ('pending', 'approved'));
exception when duplicate_object then null; end $$;

-- Two people who agreed to hold each other accountable. a_id is always the smaller id so a pair is stored once.
create table if not exists public.fit_partners (
  id bigint generated always as identity primary key,
  a_id bigint not null references public.fit_users(id) on delete cascade,
  b_id bigint not null references public.fit_users(id) on delete cascade,
  requested_by bigint not null,
  status text not null default 'pending' check (status in ('pending', 'active')),
  created_at timestamptz not null default now(),
  unique (a_id, b_id),
  check (a_id < b_id)
);
create index if not exists fit_partners_b on public.fit_partners (b_id);

create table if not exists public.fit_partner_msgs (
  id bigint generated always as identity primary key,
  pair_id bigint not null references public.fit_partners(id) on delete cascade,
  from_id bigint not null references public.fit_users(id) on delete cascade,
  kind text not null check (kind in ('cheer', 'nudge', 'note', 'milestone')),
  body text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists fit_partner_msgs_pair on public.fit_partner_msgs (pair_id, id desc);

-- The forum everyone with an account can read and post in.
create table if not exists public.fit_topics (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  category text not null,
  title text not null,
  body text not null default '',
  pinned boolean not null default false,
  hidden boolean not null default false,
  replies int not null default 0,
  last_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists fit_topics_list on public.fit_topics (pinned desc, last_at desc);

create table if not exists public.fit_replies (
  id bigint generated always as identity primary key,
  topic_id bigint not null references public.fit_topics(id) on delete cascade,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  body text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists fit_replies_topic on public.fit_replies (topic_id, id);

-- "Encourage" taps on topics and replies. kind is 'topic' or 'reply'.
create table if not exists public.fit_encourage (
  user_id bigint not null references public.fit_users(id) on delete cascade,
  kind text not null,
  target bigint not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, target)
);
create index if not exists fit_encourage_target on public.fit_encourage (kind, target);

create table if not exists public.fit_forum_reports (
  id bigint generated always as identity primary key,
  reporter_id bigint references public.fit_users(id) on delete set null,
  kind text not null,
  target bigint not null,
  reason text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Phone and browser push subscriptions, and a log so each reminder goes out once a day at most.
create table if not exists public.fit_push (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists fit_push_user on public.fit_push (user_id);

create table if not exists public.fit_push_log (
  user_id bigint not null references public.fit_users(id) on delete cascade,
  kind text not null,
  day date not null,
  primary key (user_id, kind, day)
);

-- Server settings, such as the push signing keys the API creates on first use.
create table if not exists public.fit_config (
  key text primary key,
  value text not null
);

do $$
declare t text;
begin
  foreach t in array array['fit_partners','fit_partner_msgs','fit_topics','fit_replies','fit_encourage','fit_forum_reports','fit_push','fit_push_log','fit_config'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
