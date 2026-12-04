-- RLS policy conditions, applied by hand instead of via `drizzle-kit push`.
-- `drizzle-kit push` (as of drizzle-orm 0.45.2 / drizzle-kit 0.31.10) creates
-- the named policy shell correctly but silently drops the USING/WITH CHECK
-- expressions on apply — `drizzle-kit generate` emits the right SQL, `push`
-- just doesn't apply it. db/schema.ts only does `.enableRLS()` per table;
-- this file is the actual source of truth for policy conditions. Safe to
-- run repeatedly (drops + recreates each policy).

drop policy if exists "exercises_select_all" on "exercises";
create policy "exercises_select_all" on "exercises" as permissive for select to "authenticated" using (true);

drop policy if exists "exercises_insert_own" on "exercises";
create policy "exercises_insert_own" on "exercises" as permissive for insert to "authenticated" with check (created_by = auth.uid());

drop policy if exists "exercises_update_own" on "exercises";
create policy "exercises_update_own" on "exercises" as permissive for update to "authenticated" using (created_by = auth.uid()) with check (created_by = auth.uid());

drop policy if exists "exercises_delete_own" on "exercises";
create policy "exercises_delete_own" on "exercises" as permissive for delete to "authenticated" using (created_by = auth.uid());

-- Deletes an exercise and the caller's own uses of it (their sets go via
-- cascade) in one transaction. Runs as the caller, so RLS scopes the
-- session_exercises delete to their sessions; if someone else's session still
-- uses the exercise, the foreign key aborts the whole thing. Deleting an
-- already-deleted exercise is a no-op, so a replayed change succeeds.
create or replace function delete_exercise(target uuid) returns void
language plpgsql security invoker as $$
begin
  if exists (select 1 from exercises where id = target and created_by is distinct from auth.uid()) then
    raise exception 'Only the person who created an exercise can delete it';
  end if;
  delete from session_exercises where exercise_id = target;
  delete from exercises where id = target;
end;
$$;

drop policy if exists "sessions_all_own" on "sessions";
create policy "sessions_all_own" on "sessions" as permissive for all to "authenticated" using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "session_exercises_all_own" on "session_exercises";
create policy "session_exercises_all_own" on "session_exercises" as permissive for all to "authenticated"
  using (exists (select 1 from sessions s where s.id = session_id and s.user_id = auth.uid()))
  with check (exists (select 1 from sessions s where s.id = session_id and s.user_id = auth.uid()));

drop policy if exists "user_settings_all_own" on "user_settings";
create policy "user_settings_all_own" on "user_settings" as permissive for all to "authenticated" using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "sets_all_own" on "sets";
create policy "sets_all_own" on "sets" as permissive for all to "authenticated"
  using (exists (
    select 1 from session_exercises se
    join sessions s on s.id = se.session_id
    where se.id = session_exercise_id and s.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from session_exercises se
    join sessions s on s.id = se.session_id
    where se.id = session_exercise_id and s.user_id = auth.uid()
  ));
