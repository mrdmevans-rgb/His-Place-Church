-- Direct messages in the portal.
-- Any leader, pastor, or admin can send a private message to anyone in the portal.
-- Members can reply to a leader who has messaged them, but can't start a conversation.
-- Only the two people in a conversation can read it. Nobody else, pastors and admins included.
-- The person gets a short email (and a phone notification if they turned those on) saying a
-- message is waiting. The message itself is never emailed.

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient uuid not null references public.profiles (id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 4000),
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender <> recipient)
);
create index if not exists direct_messages_recipient_idx on public.direct_messages (recipient, read_at);
create index if not exists direct_messages_sender_idx on public.direct_messages (sender, created_at);

-- Can the signed-in person send a message to p_to?
create or replace function public.dm_can_send(p_to uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_member()
    and p_to is distinct from auth.uid()
    and exists (select 1 from public.profiles p where p.id = p_to and p.active and p.role in ('admin', 'pastor', 'leader', 'member'))
    and (public.is_staff()
         or exists (select 1 from public.direct_messages d where d.sender = p_to and d.recipient = auth.uid()))
$$;
revoke all on function public.dm_can_send(uuid) from public, anon;
grant execute on function public.dm_can_send(uuid) to authenticated;

-- People can't fake who sent a message or when, and once sent a message can't be edited.
-- The only change allowed is the person it was sent to marking it read.
create or replace function public.guard_direct_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- the server
  if tg_op = 'INSERT' then
    new.sender := auth.uid(); new.read_at := null; new.emailed_at := null; new.created_at := now();
    new.body := btrim(new.body);
  elsif new.sender is distinct from old.sender or new.recipient is distinct from old.recipient
     or new.body is distinct from old.body or new.created_at is distinct from old.created_at
     or new.emailed_at is distinct from old.emailed_at then
    raise exception 'A message can''t be changed once it''s sent';
  elsif old.read_at is not null and new.read_at is distinct from old.read_at then
    raise exception 'That message is already marked read';
  elsif new.read_at is not null then
    new.read_at := now();
  end if;
  return new;
end $$;
drop trigger if exists direct_messages_guard on public.direct_messages;
create trigger direct_messages_guard before insert or update on public.direct_messages
  for each row execute function public.guard_direct_message();

alter table public.direct_messages enable row level security;
drop policy if exists "dm: the two people read" on public.direct_messages;
create policy "dm: the two people read" on public.direct_messages for select to authenticated
  using (public.is_member() and (sender = auth.uid() or recipient = auth.uid()));
drop policy if exists "dm: send" on public.direct_messages;
create policy "dm: send" on public.direct_messages for insert to authenticated
  with check (sender = auth.uid() and public.dm_can_send(recipient));
drop policy if exists "dm: recipient marks read" on public.direct_messages;
create policy "dm: recipient marks read" on public.direct_messages for update to authenticated
  using (recipient = auth.uid() and public.is_member()) with check (recipient = auth.uid());
-- No delete policy: messages stay, like a letter. An admin can remove one from the database if ever needed.
revoke all on public.direct_messages from anon;

-- The email heads-up. On by default, like the other personal notes.
alter table public.email_prefs add column if not exists direct_messages boolean not null default true;
-- Anyone who already turned every email off stays off.
update public.email_prefs set direct_messages = false
where not (pastor_answers or weekly_reading or discussions or help_board or prayer_wall or gatherings or care
  or care_reminders or prayer_updates or post_replies or weekly_highlights or checkin_notes);
