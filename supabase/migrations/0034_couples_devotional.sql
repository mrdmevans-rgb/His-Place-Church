-- Couples devotional: each member keeps their own place in the 52 week devotional.
-- started_on is the day they began. done holds the day numbers (1 to 364) they've marked finished.
-- Only you can see or change your own row. Husband and wife each keep their own, usually with the same start day.

create table if not exists public.couples_devo (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  started_on date not null,
  done smallint[] not null default '{}' check (cardinality(done) <= 364),
  updated_at timestamptz not null default now()
);

alter table public.couples_devo enable row level security;
create policy "couples devo: own read" on public.couples_devo for select to authenticated using (user_id = auth.uid());
create policy "couples devo: own add" on public.couples_devo for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "couples devo: own change" on public.couples_devo for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member());
create policy "couples devo: own delete" on public.couples_devo for delete to authenticated using (user_id = auth.uid());
revoke all on public.couples_devo from anon;
