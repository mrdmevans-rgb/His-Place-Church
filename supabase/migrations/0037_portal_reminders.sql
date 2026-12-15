-- Phone reminders for the member portal. Everything is opt in:
--   portal_push   the devices where someone turned notifications on
--   remind_hour   the hour (Eastern) for the Read together reminder, or null for none
--   notify_replies whether to hear when someone replies to their Read together comment
-- Devices are saved and removed through /api/push, which checks the sign-in.
-- Members can see and remove their own devices, never anyone else's.
create table if not exists public.portal_push (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 8 and 100),
  created_at timestamptz not null default now()
);
create index if not exists portal_push_user on public.portal_push (user_id);
alter table public.portal_push enable row level security;
revoke all on public.portal_push from anon;
drop policy if exists "portal push: own read" on public.portal_push;
create policy "portal push: own read" on public.portal_push for select to authenticated using (user_id = auth.uid());
drop policy if exists "portal push: own remove" on public.portal_push;
create policy "portal push: own remove" on public.portal_push for delete to authenticated using (user_id = auth.uid());

alter table public.profiles add column if not exists remind_hour smallint check (remind_hour is null or remind_hour between 5 and 21);
alter table public.profiles add column if not exists notify_replies boolean not null default true;

-- What went out, so nobody gets the same reminder twice in a day. Server only.
create table if not exists public.portal_push_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (length(kind) between 1 and 80),
  day date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, day)
);
alter table public.portal_push_log enable row level security;
revoke all on public.portal_push_log from anon, authenticated;
