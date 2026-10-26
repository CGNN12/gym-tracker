-- When a template's content changes but updated_at was not set by the writer (e.g. the coach
-- agent edits set targets), stamp it with the current time so the device can tell the row changed.
-- Rewriting the same content (the device mirroring itself) leaves updated_at alone.
create function public.workouts_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.updated_at = old.updated_at
     and (new.name, new.exercises) is distinct from (old.name, old.exercises) then
    new.updated_at := (extract(epoch from now()) * 1000)::bigint;
  end if;
  return new;
end;
$$;

create trigger workouts_touch_updated_at
before update on public.workouts
for each row execute function public.workouts_touch_updated_at();
