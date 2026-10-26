-- Rejects a template whose exercises the app would not accept (same rules as isValidWorkout in
-- src/db/backup.ts), so a broken write from the coach agent fails right away instead of being
-- skipped and overwritten by the phone on the next sync.
--   exercises: [{ exerciseId: integer > 0, restSec: number, sets: [{ weightKg: number | null,
--                 reps: number | null, durationSec?: number, ... }] }]
-- CASE keeps the checks in order, so a value is only cast or expanded once its type is known.
create function public.is_valid_workout_exercises(exercises jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(exercises) <> 'array' then false else not exists (
    select 1 from jsonb_array_elements(exercises) e
    where case
      when jsonb_typeof(e) <> 'object' then true
      when coalesce(jsonb_typeof(e->'exerciseId'), '') <> 'number' then true
      when (e->>'exerciseId')::numeric <= 0 or (e->>'exerciseId')::numeric % 1 <> 0 then true
      when coalesce(jsonb_typeof(e->'restSec'), '') <> 'number' then true
      when coalesce(jsonb_typeof(e->'sets'), '') <> 'array' then true
      else exists (
        select 1 from jsonb_array_elements(e->'sets') s
        where jsonb_typeof(s) <> 'object'
           or coalesce(jsonb_typeof(s->'weightKg'), '') not in ('number', 'null')
           or coalesce(jsonb_typeof(s->'reps'), '') not in ('number', 'null')
           -- missing is fine, null is not
           or coalesce(jsonb_typeof(s->'durationSec'), 'number') <> 'number'
      )
    end
  ) end
$$;

alter table public.workouts
  add constraint workouts_exercises_valid check (public.is_valid_workout_exercises(exercises));
