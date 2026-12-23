-- A dependable clock for reminders. GitHub's schedule was only running every few hours, so most reminders never went out.
-- The database now calls the two reminder checks itself, once an hour. Both checks decide who is due and never repeat
-- a reminder, so it's safe that the GitHub schedules stay on as a backup.
-- It sends no personal information and no keys, only an empty request to our own site.
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise notice 'pg_cron or pg_net is not available here, so the hourly clock was not set up.';
    return;
  end if;

  create extension if not exists pg_cron with schema pg_catalog;
  create extension if not exists pg_net with schema extensions;

  -- Scheduling again under the same name replaces the old schedule instead of adding a second one.
  perform cron.schedule('fit-reminders-hourly', '1 * * * *', $job$
    select net.http_post(
      url := 'https://www.hpcchurch.church/api/fit?a=tick',
      body := '{}'::jsonb,
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 60000
    )
  $job$);
  perform cron.schedule('portal-reminders-hourly', '2 * * * *', $job$
    select net.http_post(
      url := 'https://www.hpcchurch.church/api/push?a=tick',
      body := '{}'::jsonb,
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 60000
    )
  $job$);
end
$$;
