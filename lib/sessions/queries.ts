import type { SupabaseClient } from "@supabase/supabase-js";
import type { LoggedSet, SessionWithSets } from "./data";

// Shared by server reads (lib/sessions/data.ts) and on-demand browser reads
// (the homepage's expanded rows and export), so it takes either client.

const SESSION_WITH_SETS_SELECT = `
  id,
  userId:user_id,
  createdAt:created_at,
  completedAt:completed_at,
  notes,
  currentExerciseId:current_session_exercise_id,
  exercises:session_exercises(
    id,
    position,
    exerciseId:exercise_id,
    settings,
    exercise:exercises(name),
    sets(
      id,
      performedAt:performed_at,
      weight,
      weightUnit:weight_unit,
      reps,
      notes
    )
  )
`;

type SessionWithSetsRow = Omit<SessionWithSets, "exercises"> & {
  exercises: {
    id: string;
    position: number;
    exerciseId: string;
    settings: string | null;
    exercise: unknown;
    sets: LoggedSet[];
  }[];
};

function mapSessionWithSets(row: SessionWithSetsRow): SessionWithSets {
  return {
    ...row,
    exercises: row.exercises.map(({ exercise, ...rest }) => ({
      ...rest,
      // supabase-js can't infer this embed is to-one from an untyped query;
      // at runtime PostgREST returns a single object since
      // session_exercises.exercise_id -> exercises.id is many-to-one.
      exerciseName: (exercise as { name: string }).name,
    })),
  };
}

// The caller's sessions (RLS), newest first, or just the one with `id`.
export async function selectSessionsWithSets(supabase: SupabaseClient, id?: string): Promise<SessionWithSets[]> {
  let query = supabase.from("sessions").select(SESSION_WITH_SETS_SELECT);
  if (id) query = query.eq("id", id);
  let { data, error } = await query
    .order("created_at", { ascending: false, nullsFirst: true })
    .order("position", { referencedTable: "session_exercises" })
    .order("performed_at", { referencedTable: "session_exercises.sets" });

  if (error) throw error;
  return ((data ?? []) as unknown as SessionWithSetsRow[]).map(mapSessionWithSets);
}
