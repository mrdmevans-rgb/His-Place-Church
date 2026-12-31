-- Renewed Strength: let the activity log count a few more things.
-- Prayer walks and printed plans were already being sent, but the table only allowed the first four kinds, so
-- every one was turned away. This also adds the photo helpers (menu, plate, label), describing a meal in words,
-- and the camera form check. Still one row per person, per day, per kind, and never what anybody ate or did.
-- Safe to run more than once. No existing rows change.
alter table public.fit_activity drop constraint if exists fit_activity_kind_check;
alter table public.fit_activity add constraint fit_activity_kind_check
  check (kind in ('open', 'devo', 'share', 'install', 'prayerwalk', 'print', 'menu', 'plate', 'label', 'describe', 'form'));
