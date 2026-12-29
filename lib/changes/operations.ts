import type { SupabaseClient } from "@supabase/supabase-js";
import { HANDLE_RULES } from "@/lib/handle";
import type { ChangePayload, ExerciseFields } from "./types";

export const CHANGE_TIMEOUT_MS = 15_000;
export const HANDLE_TAKEN = "That handle is already taken";

function check({ error }: { error: { message: string } | null }) {
  if (error) throw new Error(error.message);
}

function exerciseColumns(p: ExerciseFields) {
  return {
    name: p.name,
    description: p.description,
    video_url: p.videoUrl,
    muscle_groups: p.muscleGroups,
    secondary_muscle_groups: p.secondaryMuscleGroups ?? [],
    parent_exercise_id: p.parentExerciseId,
  };
}

export async function runChange(
  payload: ChangePayload,
  supabase: SupabaseClient,
  signal: AbortSignal,
  userId: string,
) {
  let upsert = (table: string, row: object) =>
    supabase.from(table).upsert(row, { onConflict: "id" }).abortSignal(signal);
  let updateSession = async (sessionId: string, row: object) =>
    check(await supabase.from("sessions").update(row).eq("id", sessionId).abortSignal(signal));

  switch (payload.kind) {
    case "createSession":
      return check(
        await upsert("sessions", {
          id: payload.sessionId,
          user_id: userId,
          created_at: payload.createdAt,
        }),
      );
    // Exercises and sets go with it via cascade.
    case "deleteSession":
      return check(await supabase.from("sessions").delete().eq("id", payload.sessionId).abortSignal(signal));
    case "updateSessionDate":
      return updateSession(payload.sessionId, { created_at: payload.createdAt });
    case "updateSessionNotes":
      return updateSession(payload.sessionId, { notes: payload.notes });
    case "createExercise":
      return check(
        await upsert("exercises", {
          id: payload.exerciseId,
          ...exerciseColumns(payload),
          created_by: userId,
        }),
      );
    case "updateExercise":
      return check(
        await supabase
          .from("exercises")
          .update(exerciseColumns(payload))
          .eq("id", payload.exerciseId)
          .abortSignal(signal),
      );
    case "deleteExercise":
      return check(await supabase.rpc("delete_exercise", { target: payload.exerciseId }).abortSignal(signal));
    case "mergeExercises":
      return check(
        await supabase.rpc("merge_exercises", { source: payload.sourceId, target: payload.targetId }).abortSignal(signal),
      );
    case "addSessionExercise":
      return check(
        await upsert("session_exercises", {
          id: payload.sessionExerciseId,
          session_id: payload.sessionId,
          exercise_id: payload.exerciseId,
          position: payload.position,
        }),
      );
    case "changeSessionExercise":
      return check(
        await supabase
          .from("session_exercises")
          .update({ exercise_id: payload.exerciseId })
          .eq("id", payload.sessionExerciseId)
          .abortSignal(signal),
      );
    case "updateExerciseSettings":
      return check(
        await supabase
          .from("session_exercises")
          .update({ settings: payload.settings })
          .eq("id", payload.sessionExerciseId)
          .abortSignal(signal),
      );
    case "updateExerciseNotes":
      return check(
        await supabase
          .from("session_exercises")
          .update({ notes: payload.notes })
          .eq("id", payload.sessionExerciseId)
          .abortSignal(signal),
      );
    case "removeSessionExercise":
      return check(
        await supabase
          .from("session_exercises")
          .delete()
          .eq("id", payload.sessionExerciseId)
          .abortSignal(signal),
      );
    case "reorderSessionExercises":
      return (
        await Promise.all(
          payload.order.map((id, position) =>
            supabase.from("session_exercises").update({ position }).eq("id", id).abortSignal(signal),
          ),
        )
      ).forEach(check);
    case "logSet":
      return check(
        await upsert("sets", {
          id: payload.setId,
          session_exercise_id: payload.sessionExerciseId,
          weight: payload.weight,
          weight_unit: payload.weightUnit,
          reps: payload.reps,
          performed_at: payload.performedAt,
        }),
      );
    case "updateSet":
      return check(
        await supabase
          .from("sets")
          .update({ weight: payload.weight, weight_unit: payload.weightUnit, reps: payload.reps })
          .eq("id", payload.setId)
          .abortSignal(signal),
      );
    case "deleteSet":
      return check(await supabase.from("sets").delete().eq("id", payload.setId).abortSignal(signal));
    case "setCurrentExercise":
      return updateSession(payload.sessionId, { current_session_exercise_id: payload.sessionExerciseId });
    case "updateWeightUnit":
      return check(
        await supabase
          .from("user_settings")
          .upsert({ user_id: userId, weight_unit: payload.weightUnit }, { onConflict: "user_id" })
          .abortSignal(signal),
      );
    case "updateHandle": {
      let { error } = await supabase
        .from("user_settings")
        .upsert({ user_id: userId, handle: payload.handle }, { onConflict: "user_id" })
        .abortSignal(signal);
      if (error?.code === "23505") throw new Error(HANDLE_TAKEN);
      if (error?.code === "23514") throw new Error(HANDLE_RULES);
      return check({ error });
    }
  }
}
