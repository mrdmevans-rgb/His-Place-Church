-- Fixes from the second site review.

-- ---------------------------------------------------------------------
-- 1. Member directory photos become private.
-- They were in the public team-photos bucket, which anyone on the internet could list and download, even for
-- people who hid themselves from the directory. They now live in a private bucket. Signed-in members can see
-- the photos of people listed in the directory, and everyone can always see their own. Team bio photos for the
-- public Meet the Team page stay where they are.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('member-photos', 'member-photos', false)
  on conflict (id) do update set public = false;

-- Is this folder's owner listed in the directory? The directory table itself only shows people their own row.
create or replace function public.member_photo_listed(folder text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.member_directory d join public.profiles p on p.id = d.profile_id
                 where d.profile_id::text = folder and d.listed and p.active)
$$;
revoke all on function public.member_photo_listed(text) from public, anon;
grant execute on function public.member_photo_listed(text) to authenticated;

drop policy if exists "member photos: read" on storage.objects;
create policy "member photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'member-photos' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or (public.is_member() and public.member_photo_listed((storage.foldername(name))[1]))));
drop policy if exists "member photos: upload own" on storage.objects;
create policy "member photos: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-photos' and public.is_member() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "member photos: replace own" on storage.objects;
create policy "member photos: replace own" on storage.objects for update to authenticated
  using (bucket_id = 'member-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "member photos: delete own" on storage.objects;
create policy "member photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'member-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- No more new directory photos in the public bucket. The existing ones are moved over by a one-time script,
-- then removed from the public bucket. (The old delete policy stays so that cleanup works.)
drop policy if exists "member photos: members upload own" on storage.objects;

-- ---------------------------------------------------------------------
-- 2. Website forms: an email, when given, has to look like one.
-- ---------------------------------------------------------------------
alter table public.visitors drop constraint if exists visitors_email_shape;
alter table public.visitors add constraint visitors_email_shape check (email = '' or email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');
alter table public.membership_requests drop constraint if exists membership_requests_email_shape;
alter table public.membership_requests add constraint membership_requests_email_shape check (email = '' or email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');
alter table public.web_prayers drop constraint if exists web_prayers_email_shape;
alter table public.web_prayers add constraint web_prayers_email_shape check (email = '' or email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');

-- ---------------------------------------------------------------------
-- 3. The Serve form is saved, and leaders hear about it.
-- It used to open the person's email app, so on a computer without one the interest was lost.
-- ---------------------------------------------------------------------
create table if not exists public.serve_interests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  email text not null default '' check (length(email) <= 200 and (email = '' or email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  phone text not null default '' check (length(phone) <= 40),
  areas text[] not null default '{}' check (cardinality(areas) <= 12),
  notes text not null default '' check (length(notes) <= 2000),
  followed_up_at timestamptz,
  followed_up_by uuid references public.profiles (id) on delete set null,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint serve_interests_contact check (email <> '' or phone <> '')
);
drop trigger if exists serve_interests_flood on public.serve_interests;
create trigger serve_interests_flood before insert on public.serve_interests for each row execute function public.guard_public_flood();
alter table public.serve_interests enable row level security;
drop policy if exists "serve: anyone can offer" on public.serve_interests;
create policy "serve: anyone can offer" on public.serve_interests for insert to anon, authenticated
  with check (followed_up_at is null and followed_up_by is null and notified_at is null);
drop policy if exists "serve: leaders read" on public.serve_interests;
create policy "serve: leaders read" on public.serve_interests for select to authenticated using (public.is_staff());
drop policy if exists "serve: leaders follow up" on public.serve_interests;
create policy "serve: leaders follow up" on public.serve_interests for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "serve: pastors remove" on public.serve_interests;
create policy "serve: pastors remove" on public.serve_interests for delete to authenticated using (public.is_pastoral());

alter table public.email_prefs add column if not exists serve_interest boolean not null default true;
