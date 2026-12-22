-- Renewed Strength: an admin can answer a member's note, and ask everyone one quick question a month.
-- Only api/fit.js reads or writes these, with the service key.
alter table public.fit_feedback add column if not exists reply text check (reply is null or length(reply) between 1 and 1000);
alter table public.fit_feedback add column if not exists replied_at timestamptz;
alter table public.fit_feedback add column if not exists replied_by bigint references public.fit_users(id) on delete set null;
alter table public.fit_feedback add column if not exists reply_seen boolean not null default false;
create index if not exists fit_feedback_user on public.fit_feedback (user_id, created_at desc);

create table if not exists public.fit_polls (
  id bigserial primary key,
  question text not null check (length(question) between 5 and 160),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 4),
  closed boolean not null default false,
  created_at timestamptz not null default now()
);

-- One answer per person. The app only ever shows totals.
create table if not exists public.fit_poll_answers (
  poll_id bigint not null references public.fit_polls(id) on delete cascade,
  user_id bigint not null references public.fit_users(id) on delete cascade,
  choice smallint not null check (choice between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

alter table public.fit_polls enable row level security;
alter table public.fit_poll_answers enable row level security;
revoke all on public.fit_polls, public.fit_poll_answers from anon, authenticated;
revoke all on sequence public.fit_polls_id_seq from anon, authenticated;
