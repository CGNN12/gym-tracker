-- Mirrors the Dexie tables in src/db/types.ts (the phone stays the source of truth).
-- id = the Dexie id on the device, unique per user. Timestamps are epoch ms (bigint).
-- No foreign keys between these tables (Dexie has none either), so rows can be synced in any order.

create table public.exercises (
  id bigint not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  muscle_group text not null,
  equipment text not null,
  default_rest_sec integer not null,
  -- 'time' = sets are a duration (e.g. Plank); null = weight × reps
  tracking text check (tracking = 'time'),
  is_custom boolean not null,
  primary key (user_id, id)
);

create table public.workouts (
  id bigint not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  -- WorkoutExercise[]: [{ exerciseId, sets: [{ weightKg, reps, durationSec?, warmup? }], restSec }]
  exercises jsonb not null default '[]'::jsonb,
  created_at bigint not null,
  updated_at bigint not null,
  -- Workout.order (position in the Workouts list); renamed because "order" is a reserved word
  sort_order integer,
  primary key (user_id, id)
);

-- Only finished sessions are synced, so finished_at is required and the live rest timer is left out.
create table public.sessions (
  id bigint not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_id bigint,
  workout_name text not null,
  -- SessionExercise[]: completed sets only
  exercises jsonb not null default '[]'::jsonb,
  started_at bigint not null,
  finished_at bigint not null,
  primary key (user_id, id)
);

create table public.set_logs (
  id bigint not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id bigint not null,
  exercise_id bigint not null,
  set_index integer not null,
  -- 0 for a time set (see duration_sec)
  weight_kg numeric not null,
  reps integer not null,
  duration_sec integer,
  rir integer,
  completed_at bigint not null,
  warmup boolean,
  primary key (user_id, id)
);
