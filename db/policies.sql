-- Source of truth for RLS policy conditions, check constraints and
-- functions, applied after `drizzle-kit push` by `npm run db:push`.
-- `drizzle-kit push` (drizzle-orm 0.45.2 / drizzle-kit 0.31.10) drops the
-- USING/WITH CHECK expressions when it creates a policy, and never updates a
-- check constraint it already knows by name. Every policy and check here must
-- also be declared (by name) in db/schema.ts, or push drops it, leaving the
-- live app without it until this file runs. Safe to run repeatedly: it runs
-- as one implicit transaction, so the drop + recreate pairs leave no gap.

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

-- Backstop for lib/handle.ts, which can't run here (the browser writes this
-- table directly). Lives here rather than in db/schema.ts because
-- `drizzle-kit push` never updates a check constraint whose name it already
-- knows. Rejects: empty or un-normalized text; over 47 code points;
-- characters that break a URL path; invisible/bidi characters, except the
-- joiner, presentation selector and tags that emoji are built from, which
-- may not attach to a letter or digit (bar keycaps like 1️⃣); and 5+ stacked
-- combining marks.
alter table user_settings drop constraint if exists user_settings_handle_format;
alter table user_settings add constraint user_settings_handle_format check (
  handle <> ''
  and handle is nfc normalized
  and char_length(handle) <= 47
  and handle !~ '[[:space:][:cntrl:]/.?#%\x5C]'
  and handle !~ '[\xAD\x34F\x61C\x115F\x1160\x17B4\x17B5\x180B-\x180F\x200B\x200C\x200E\x200F\x202A-\x202E\x2060-\x206F\x3164\xFE00-\xFE0E\xFEFF\xFFA0\xFFF0-\xFFF8\x1BCA0-\x1BCA3\x1D173-\x1D17A\xE0000-\xE001F\xE0080-\xE0FFF]'
  and handle !~ '[[:alnum:]_-]\x200D|\x200D[[:alnum:]_-]|^\x200D|\x200D$|[[:alnum:]_-]\xFE0F(?!\x20E3)|[[:alnum:]_-][\xE0020-\xE007F]'
  and handle !~ '[\x300-\x36F\x1AB0-\x1AFF\x1DC0-\x1DFF\x20D0-\x20FF\xFE20-\xFE2F]{5}'
);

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
