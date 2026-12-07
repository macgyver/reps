import { createClient } from "@/lib/supabase/server";

export type Exercise = {
  id: string;
  name: string;
  description: string | null;
  videoUrl: string | null;
  muscleGroups: string[];
  secondaryMuscleGroups: string[];
  createdBy: string;
  parentExerciseId: string | null;
  parentExerciseName: string | null;
};

type ExerciseRow = {
  id: string;
  name: string;
  description: string | null;
  videoUrl: string | null;
  muscleGroups: string[];
  secondaryMuscleGroups: string[];
  createdBy: string;
  parentExerciseId: string | null;
  parent: { name: string } | null;
};

const EXERCISE_SELECT = `
  id,
  name,
  description,
  videoUrl:video_url,
  muscleGroups:muscle_groups,
  secondaryMuscleGroups:secondary_muscle_groups,
  createdBy:created_by,
  parentExerciseId:parent_exercise_id,
  parent:exercises!parent_exercise_id(name)
`;

function mapExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    videoUrl: row.videoUrl,
    muscleGroups: row.muscleGroups,
    secondaryMuscleGroups: row.secondaryMuscleGroups,
    createdBy: row.createdBy,
    parentExerciseId: row.parentExerciseId,
    parentExerciseName: row.parent?.name ?? null,
  };
}

export async function getExercises(): Promise<Exercise[]> {
  let supabase = await createClient();
  let { data, error } = await supabase.from("exercises").select(EXERCISE_SELECT).order("name");

  if (error) throw error;
  return ((data ?? []) as unknown as ExerciseRow[]).map(mapExercise);
}

export type ExerciseUsage = {
  sessionCount: number;
  recent: { sessionId: string; createdAt: string | null; setCount: number }[];
};

// The caller's sessions (RLS) that include this exercise, newest first.
export async function getExerciseUsage(exerciseId: string, limit = 3): Promise<ExerciseUsage> {
  let supabase = await createClient();
  let { data, count, error } = await supabase
    .from("sessions")
    .select("id, createdAt:created_at, session_exercises!inner(sets(count))", { count: "exact" })
    .eq("session_exercises.exercise_id", exerciseId)
    .order("created_at", { ascending: false, nullsFirst: false })
    .limit(limit);

  if (error) throw error;
  let rows = (data ?? []) as unknown as { id: string; createdAt: string | null; session_exercises: { sets: { count: number }[] }[] }[];
  return {
    sessionCount: count ?? rows.length,
    recent: rows.map((row) => ({
      sessionId: row.id,
      createdAt: row.createdAt,
      setCount: row.session_exercises.reduce((sum, use) => sum + (use.sets[0]?.count ?? 0), 0),
    })),
  };
}

export async function getExercise(id: string): Promise<Exercise | null> {
  let supabase = await createClient();
  let { data, error } = await supabase
    .from("exercises")
    .select(EXERCISE_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data ? mapExercise(data as unknown as ExerciseRow) : null;
}
