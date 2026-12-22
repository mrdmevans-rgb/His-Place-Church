-- Renewed Strength: church walks people can sign up for. An admin posts a time and place, members tap "I'm coming."
-- Only api/fit.js reads or writes these, with the service key.
create table if not exists public.fit_walks (
  id bigserial primary key,
  title text not null check (length(title) between 1 and 60),
  place text not null check (length(place) between 1 and 120),
  note text not null default '' check (length(note) <= 400),
  starts_at timestamptz not null,
  tz text not null default 'America/New_York' check (length(tz) <= 60),
  cancelled boolean not null default false,
  reminded boolean not null default false,
  created_by bigint references public.fit_users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists fit_walks_when on public.fit_walks (starts_at);

create table if not exists public.fit_walk_going (
  walk_id bigint not null references public.fit_walks(id) on delete cascade,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (walk_id, user_id)
);
create index if not exists fit_walk_going_user on public.fit_walk_going (user_id);

alter table public.fit_walks enable row level security;
alter table public.fit_walk_going enable row level security;
revoke all on public.fit_walks, public.fit_walk_going from anon, authenticated;
revoke all on sequence public.fit_walks_id_seq from anon, authenticated;
