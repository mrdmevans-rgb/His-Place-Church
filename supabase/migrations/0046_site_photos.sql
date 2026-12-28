-- Website photos that leaders upload from the portal.
-- Leaders upload into a private holding bucket. Only an admin can approve a photo; the
-- admin's browser then copies it into the public site-photos bucket, and only approved
-- photos are listed on the public website (through public_site_photos()).

insert into storage.buckets (id, name, public) values ('site-photos-pending', 'site-photos-pending', false)
on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('site-photos', 'site-photos', true)
on conflict (id) do nothing;

create table public.site_photos (
  id uuid primary key default gen_random_uuid(),
  bucket text not null default 'site-photos-pending' check (bucket in ('site-photos-pending', 'site-photos')),
  path text not null,
  caption text not null default '' check (char_length(caption) <= 120),
  width int check (width between 1 and 10000),
  height int check (height between 1 and 10000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  uploaded_by uuid references public.profiles(id) on delete set null default auth.uid(),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'approved' or bucket = 'site-photos')
);
create index site_photos_status_idx on public.site_photos (status, reviewed_at desc);

-- Leaders' uploads always start pending in the holding bucket, under their own folder.
-- Only an admin can change a photo after that (approve, hide, caption).
create or replace function public.guard_site_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- server and migrations
  if tg_op = 'INSERT' then
    new.uploaded_by := auth.uid();
    new.status := 'pending';
    new.bucket := 'site-photos-pending';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.created_at := now();
    if split_part(new.path, '/', 1) <> auth.uid()::text then
      raise exception 'Photos go in your own folder.';
    end if;
    return new;
  end if;
  if not public.is_admin() then raise exception 'Only an admin can change a website photo.'; end if;
  new.uploaded_by := old.uploaded_by;
  new.created_at := old.created_at;
  if new.status is distinct from old.status then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end $$;
create trigger guard_site_photo before insert or update on public.site_photos
  for each row execute function public.guard_site_photo();

alter table public.site_photos enable row level security;
revoke all on public.site_photos from anon;
create policy "site photos: staff read" on public.site_photos for select to authenticated using (public.is_staff());
create policy "site photos: staff add" on public.site_photos for insert to authenticated
  with check (public.is_staff() and uploaded_by = auth.uid());
create policy "site photos: admin edit" on public.site_photos for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "site photos: admin or own pending delete" on public.site_photos for delete to authenticated
  using (public.is_admin() or (uploaded_by = auth.uid() and status = 'pending'));

-- Holding bucket: leaders write to their own folder; staff can view; admin or owner can delete.
create policy "site pending: staff upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-photos-pending' and public.is_staff() and (storage.foldername(name))[1] = auth.uid()::text);
create policy "site pending: staff view" on storage.objects for select to authenticated
  using (bucket_id = 'site-photos-pending' and public.is_staff());
create policy "site pending: admin or own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'site-photos-pending' and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text));

-- Public bucket: only an admin adds or removes; anyone can view.
create policy "site photos: admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-photos' and public.is_admin());
create policy "site photos: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'site-photos' and public.is_admin());
create policy "site photos: anyone view" on storage.objects for select to anon, authenticated
  using (bucket_id = 'site-photos');

-- What the public website reads: approved photos only, newest first.
create or replace function public.public_site_photos()
returns table (id uuid, path text, caption text, width int, height int, approved_at timestamptz)
language sql stable security definer set search_path = public as $$
  select id, path, caption, width, height, reviewed_at
  from public.site_photos where status = 'approved' and bucket = 'site-photos'
  order by reviewed_at desc nulls last limit 60
$$;
revoke all on function public.public_site_photos() from public;
grant execute on function public.public_site_photos() to anon, authenticated;
