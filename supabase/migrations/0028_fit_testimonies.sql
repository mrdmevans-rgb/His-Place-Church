-- Renewed Strength: member stories. A member writes one, an admin approves it, and approved stories
-- show on a public wall. Reached only through api/fit.js with the service key.
create table if not exists public.fit_testimonies (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  body text not null,
  lost int check (lost is null or (lost > 0 and lost < 1000)),
  show_name boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
create index if not exists fit_testimonies_wall on public.fit_testimonies (status, approved_at desc);
create index if not exists fit_testimonies_user on public.fit_testimonies (user_id);

alter table public.fit_testimonies enable row level security;
revoke all on public.fit_testimonies from anon, authenticated;
