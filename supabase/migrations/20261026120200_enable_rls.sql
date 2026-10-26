-- Every row belongs to the signed-in user; nobody else (and no anonymous request) can see or change it.
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.sessions enable row level security;
alter table public.set_logs enable row level security;

create policy "Own rows only" on public.exercises
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Own rows only" on public.workouts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Own rows only" on public.sessions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Own rows only" on public.set_logs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
