-- Archive and delete for portal messages (0045).
-- Each person manages their own inbox. Archiving tucks a conversation away; a new message
-- brings it back. Deleting removes the conversation, up to that moment, from your inbox only.
-- The other person keeps their copy, the same as a letter you throw away.

create table if not exists public.dm_inbox (
  owner uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  other uuid not null references public.profiles (id) on delete cascade,
  archived_at timestamptz,
  cleared_before timestamptz,
  primary key (owner, other),
  check (owner <> other)
);

-- Times are always set by the database, and a delete can't be undone by moving the line back.
create or replace function public.guard_dm_inbox() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  new.owner := auth.uid();
  if new.archived_at is not null then new.archived_at := now(); end if;
  if tg_op = 'UPDATE' then
    if new.other is distinct from old.other then raise exception 'That can''t be changed'; end if;
    if old.archived_at is not null and new.archived_at is not null then new.archived_at := old.archived_at; end if;
    if new.cleared_before is distinct from old.cleared_before then
      if new.cleared_before is null then raise exception 'A deleted conversation can''t be brought back'; end if;
      new.cleared_before := now();
    end if;
  elsif new.cleared_before is not null then
    new.cleared_before := now();
  end if;
  return new;
end $$;
drop trigger if exists dm_inbox_guard on public.dm_inbox;
create trigger dm_inbox_guard before insert or update on public.dm_inbox
  for each row execute function public.guard_dm_inbox();

alter table public.dm_inbox enable row level security;
revoke all on public.dm_inbox from anon;
drop policy if exists "dm inbox: own" on public.dm_inbox;
create policy "dm inbox: own" on public.dm_inbox for all to authenticated
  using (owner = auth.uid() and public.is_member())
  with check (owner = auth.uid() and public.is_member());

-- When did the signed-in person delete their conversation with p_other? (null if never)
create or replace function public.dm_cleared_before(p_other uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select cleared_before from public.dm_inbox where owner = auth.uid() and other = p_other
$$;
revoke all on function public.dm_cleared_before(uuid) from public, anon;
grant execute on function public.dm_cleared_before(uuid) to authenticated;

-- Deleted messages drop out of your own view; the other person still sees theirs.
drop policy if exists "dm: the two people read" on public.direct_messages;
create policy "dm: the two people read" on public.direct_messages for select to authenticated
  using (public.is_member() and (sender = auth.uid() or recipient = auth.uid())
    and created_at > coalesce(public.dm_cleared_before(case when sender = auth.uid() then recipient else sender end), '-infinity'));
