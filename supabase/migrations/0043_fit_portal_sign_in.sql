-- Renewed Strength: portal members can open the fitness app with their portal sign in.
-- portal_id ties one fitness account to one portal account. The passes are one time and last five minutes,
-- and only a scrambled copy is kept. Reached only through api/fit.js with the service key.
alter table public.fit_users add column if not exists portal_id uuid references auth.users(id) on delete set null;
create unique index if not exists fit_users_portal on public.fit_users (portal_id) where portal_id is not null;

create table if not exists public.fit_portal_passes (
  token text primary key,
  portal_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '',
  email text,
  used boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists fit_portal_passes_expires on public.fit_portal_passes (expires_at);
alter table public.fit_portal_passes enable row level security;
revoke all on public.fit_portal_passes from anon, authenticated;

-- Sign-in codes can now come from the portal too.
alter table public.fit_login_links drop constraint if exists fit_login_links_made_by_check;
alter table public.fit_login_links add constraint fit_login_links_made_by_check check (made_by in ('admin', 'email', 'portal'));
