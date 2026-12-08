-- Renewed Strength: let an account keep a person's plan and workout history in sync
-- between the website and the installed phone app. Only the API (service key) touches it.
alter table public.fit_users add column if not exists app_data jsonb;
alter table public.fit_users add column if not exists app_data_at timestamptz;
