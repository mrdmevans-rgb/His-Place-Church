-- Renewed Strength: journey challenges and working out together.
--   1. A church challenge can follow a Bible journey (like Nazareth to Bethlehem).
--      Every 20 active minutes the church logs moves everyone one mile down the road.
--   2. fit_live holds what someone is doing in a workout right now, so their active
--      partners can see it, cheer, and join in. Rows are only shown while fresh.

alter table public.fit_challenges
  add column if not exists journey text
  check (journey in ('emmaus', 'jericho', 'bethlehem', 'damascus'));

create table if not exists public.fit_live (
  user_id bigint primary key references public.fit_users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  invited_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.fit_live enable row level security;
revoke all on public.fit_live from anon, authenticated;
