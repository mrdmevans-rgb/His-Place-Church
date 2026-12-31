-- The weekly backup copied every table, including each fitness member's workouts, weight, food, health answers,
-- private messages, and sign-in keys. Church admins can download those files, and most fitness members aren't part of
-- the church. This keeps what's needed to rebuild the fitness community and leaves the private parts out.
--
-- Fitness tables are left out unless they're named here, so a new one is private until somebody decides otherwise.
-- Everything belonging to the church portal is copied exactly as before.

create or replace function public.backup_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t record;
  rows jsonb;
  tables jsonb := '{}'::jsonb;
  counts jsonb := '{}'::jsonb;
  keep_fit text[] := array['fit_users', 'fit_groups', 'fit_members', 'fit_topics', 'fit_replies', 'fit_testimonies',
    'fit_challenges', 'fit_challenge_members', 'fit_devotions', 'fit_walks', 'fit_polls'];
begin
  for t in
    select table_name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
      and (table_name not like 'fit\_%' or table_name = any (keep_fit))
    order by table_name
  loop
    if t.table_name = 'fit_users' then
      select coalesce(jsonb_agg(to_jsonb(x) - 'app_data' - 'stats' - 'pass'), '[]'::jsonb) into rows from public.fit_users x;
    else
      execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t.table_name) into rows;
    end if;
    tables := tables || jsonb_build_object(t.table_name, rows);
    counts := counts || jsonb_build_object(t.table_name, jsonb_array_length(rows));
  end loop;

  -- Who has a login (no passwords). Lets accounts be matched up again after a restore.
  rows := (select coalesce(jsonb_agg(jsonb_build_object(
      'id', u.id, 'email', u.email, 'phone', u.phone,
      'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at) order by u.created_at), '[]'::jsonb)
    from auth.users u);
  counts := counts || jsonb_build_object('auth_users', jsonb_array_length(rows));

  return jsonb_build_object(
    'made_at', now(),
    'format', 1,
    'counts', counts,
    'auth_users', rows,
    'tables', tables
  );
end;
$$;

revoke all on function public.backup_snapshot() from public, anon, authenticated;
grant execute on function public.backup_snapshot() to service_role;
