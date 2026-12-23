-- Renewed Strength: things that broke on somebody's phone, so an admin can see them without waiting to be told.
-- No names, accounts, or anything typed. Repeats of the same problem add to one row.
-- Only api/fit.js reads or writes this, with the service key.
create table if not exists public.fit_errors (
  id bigserial primary key,
  sig text not null unique check (length(sig) = 64),
  msg text not null check (length(msg) between 1 and 200),
  place text not null default '' check (length(place) <= 80),
  page text not null default '' check (length(page) <= 24),
  phone text not null default '' check (length(phone) <= 40),
  version integer not null default 0,
  times integer not null default 1,
  done boolean not null default false,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index if not exists fit_errors_last on public.fit_errors (last_seen);

alter table public.fit_errors enable row level security;
revoke all on public.fit_errors from anon, authenticated;
revoke all on sequence public.fit_errors_id_seq from anon, authenticated;
