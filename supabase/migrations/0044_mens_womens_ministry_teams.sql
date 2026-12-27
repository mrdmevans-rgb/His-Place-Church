-- Add Women's ministry and Men's ministry to the teams leaders can be on (and be scheduled for).
-- Only widens the allowed list. No existing rows change.
alter table public.profiles drop constraint if exists profiles_teams_check;
alter table public.profiles add constraint profiles_teams_check
  check (teams <@ array['worship', 'sound', 'media', 'children', 'safety', 'outreach', 'womens', 'mens']::text[]);

alter table public.assignments drop constraint if exists assignments_team_check;
alter table public.assignments add constraint assignments_team_check
  check (team in ('worship', 'sound', 'media', 'children', 'safety', 'outreach', 'womens', 'mens'));
