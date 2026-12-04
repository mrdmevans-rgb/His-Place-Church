-- Each member can condense discussion threads they've already read, to save space.
-- Saved per person (so it follows them from phone to computer) as "table:id@when" keys.
-- A thread opens back up on its own when someone replies after it was condensed.
alter table public.profiles add column if not exists collapsed_threads text[] not null default '{}';
