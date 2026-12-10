-- Let people hear about new announcements and prayer requests in the morning email.
--   1. A new "announcements" email setting, on by default. Public announcements go to everyone,
--      leader announcements go to leaders only (and team ones only to that team).
--   2. "New prayer requests" is now on by default. The email only says how many are new and
--      links to the portal. No prayer details are emailed.
-- Anyone who turned every email off (or clicked unsubscribe) stays off.

alter table public.email_prefs add column if not exists announcements boolean not null default true;
alter table public.email_prefs alter column prayer_wall set default true;

-- Everyone who still gets any email now hears about prayer requests.
update public.email_prefs set prayer_wall = true
where pastor_answers or weekly_reading or discussions or help_board or gatherings or care
  or care_reminders or prayer_updates or post_replies or weekly_highlights or checkin_notes;

-- Anyone who already turned every email off stays off for announcements too.
update public.email_prefs set announcements = false
where not (pastor_answers or weekly_reading or discussions or help_board or prayer_wall or gatherings or care
  or care_reminders or prayer_updates or post_replies or weekly_highlights or checkin_notes);

-- People who never opened their email settings have no row, so the morning email skipped them.
-- Give them the defaults so they hear about announcements and prayer requests too.
insert into public.email_prefs (profile_id)
select p.id from public.profiles p
where p.active and p.role in ('admin', 'pastor', 'leader', 'member')
  and not exists (select 1 from public.email_prefs e where e.profile_id = p.id)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Members choose who sees a prayer request:
--   everyone  = the whole church family (members and leaders)
--   leaders   = pastors and leaders only
--   pastors   = pastors only (the old "pastors only" box)
-- pastors_only stays in step with share, so older screens keep working.
-- ---------------------------------------------------------------------
alter table public.member_prayers add column if not exists share text not null default 'everyone';
do $$ begin
  alter table public.member_prayers add constraint member_prayers_share_check check (share in ('everyone', 'leaders', 'pastors'));
exception when duplicate_object then null; end $$;
update public.member_prayers set share = 'pastors' where pastors_only and share <> 'pastors';

create or replace function public.member_prayer_share_sync() returns trigger
language plpgsql set search_path = public as $$
begin
  -- An older screen that only sets the "pastors only" box still keeps the request private.
  if tg_op = 'INSERT' and new.pastors_only and new.share = 'everyone' then new.share := 'pastors'; end if;
  if tg_op = 'UPDATE' and new.pastors_only is distinct from old.pastors_only and new.share = old.share then
    new.share := case when new.pastors_only then 'pastors' else 'everyone' end;
  end if;
  new.pastors_only := (new.share = 'pastors');
  return new;
end $$;
drop trigger if exists member_prayer_share_sync on public.member_prayers;
create trigger member_prayer_share_sync before insert or update on public.member_prayers
  for each row execute function public.member_prayer_share_sync();

drop policy if exists "member prayers: read" on public.member_prayers;
create policy "member prayers: read" on public.member_prayers for select to authenticated
  using (public.is_member() and (author = auth.uid() or public.is_pastoral()
    or (not hidden and (share = 'everyone' or (share = 'leaders' and public.is_staff())))));
