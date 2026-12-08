-- Renewed Strength: password help without an admin typing a temporary password.
-- An optional email on each account, and one time sign-in links (with a 6 digit code for the
-- iPhone home screen app). Reached only through api/fit.js with the service key.
alter table public.fit_users add column if not exists email text;
create unique index if not exists fit_users_email on public.fit_users (lower(email)) where email is not null;

create table if not exists public.fit_login_links (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  token text not null unique,
  code text not null,
  made_by text not null check (made_by in ('admin', 'email')),
  uses int not null default 0,
  tries int not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists fit_login_links_user on public.fit_login_links (user_id, created_at desc);

alter table public.fit_login_links enable row level security;
revoke all on public.fit_login_links from anon, authenticated;
