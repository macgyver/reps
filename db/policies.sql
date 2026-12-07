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

drop policy if exists "admins_select_own" on "admins";
create policy "admins_select_own" on "admins" as permissive for select to "authenticated" using (user_id = auth.uid());

-- Folds a duplicate exercise into the one being kept: every session's uses
-- (sets ride along) and every variant move to the target, the target fills
-- any blank fields from the source, then the source is deleted. Security
-- definer because those uses can belong to other people; only admins may
-- call it. Merging an already-deleted source is a no-op, so a replay succeeds.
create or replace function merge_exercises(source uuid, target uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  src exercises;
begin
  if not exists (select 1 from admins where user_id = auth.uid()) then
    raise exception 'Only admins can merge exercises';
  end if;
  if source = target then
    raise exception 'Can''t merge an exercise into itself';
  end if;
  select * into src from exercises where id = source;
  if not found then
    return;
  end if;
  if not exists (select 1 from exercises where id = target) then
    raise exception 'The exercise to merge into no longer exists';
  end if;

  update session_exercises set exercise_id = target where exercise_id = source;
  update exercises set parent_exercise_id = target where parent_exercise_id = source and id <> target;
  update exercises set
    description = coalesce(description, src.description),
    video_url = coalesce(video_url, src.video_url),
    muscle_groups = case when muscle_groups = '{}' then src.muscle_groups else muscle_groups end,
    secondary_muscle_groups = case when secondary_muscle_groups = '{}' then src.secondary_muscle_groups else secondary_muscle_groups end,
    parent_exercise_id = case
      when parent_exercise_id = source then null
      else coalesce(parent_exercise_id, nullif(src.parent_exercise_id, target))
    end
  where id = target;
  delete from exercises where id = source;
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
