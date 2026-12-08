-- Renewed Strength: a light daily activity log for the admin dashboard.
-- One row per person, per day, per kind of activity: open (used the app), devo (opened the
-- Devotionals page), share (shared a devotional or the app), install (looked at the install guide).
-- It counts people, not clicks, and never records what anyone read or wrote.
-- Reached only through api/fit.js with the service key.
create table if not exists public.fit_activity (
  user_id bigint not null references public.fit_users(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('open', 'devo', 'share', 'install')),
  primary key (user_id, day, kind)
);
create index if not exists fit_activity_day on public.fit_activity (day, kind);

alter table public.fit_activity enable row level security;
revoke all on public.fit_activity from anon, authenticated;
