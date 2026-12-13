-- Personal devotionals for men and for ladies: each member keeps their own place in each 52 week devotional.
-- kind says which one ('men' or 'ladies'). started_on is the day they began.
-- done holds the day numbers (1 to 364) they've marked finished.
-- Only you can see or change your own rows.

create table if not exists public.personal_devo (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('men', 'ladies')),
  started_on date not null,
  done smallint[] not null default '{}' check (cardinality(done) <= 364),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);

alter table public.personal_devo enable row level security;
create policy "personal devo: own read" on public.personal_devo for select to authenticated using (user_id = auth.uid());
create policy "personal devo: own add" on public.personal_devo for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "personal devo: own change" on public.personal_devo for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member());
create policy "personal devo: own delete" on public.personal_devo for delete to authenticated using (user_id = auth.uid());
revoke all on public.personal_devo from anon;
