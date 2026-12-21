-- Renewed Strength: notes members send to the admins from Settings, Send Dave a note.
-- An idea, a problem, or something good. Only admins can read them, through api/fit.js with the service key.
create table if not exists public.fit_feedback (
  id bigserial primary key,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  kind text not null check (kind in ('idea', 'problem', 'good')),
  body text not null check (length(body) between 1 and 2000),
  version smallint,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists fit_feedback_open on public.fit_feedback (done, created_at desc);

alter table public.fit_feedback enable row level security;
revoke all on public.fit_feedback from anon, authenticated;
