import { createClient } from "@/lib/supabase/server";
import type { WeightUnit } from "@/lib/weight-units";

export type SessionExercise = {
  id: string;
  position: number;
  exerciseId: string;
  exerciseName: string;
  settings: string | null;
};

export type Session = {
  id: string;
  userId: string;
  createdAt: string | null;
  completedAt: string | null;
  notes: string | null;
  currentExerciseId: string | null;
  exercises: SessionExercise[];
};

export type LoggedSet = {
  id: string;
  performedAt: string | null;
  weight: number | null;
  weightUnit: WeightUnit;
  reps: number | null;
  notes: string | null;
};


export type SessionExerciseWithSets = SessionExercise & {
  sets: LoggedSet[];
};

export type SessionWithSets = Omit<Session, "exercises"> & {
  exercises: SessionExerciseWithSets[];
};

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

type SessionWithSetsRow = {
  id: string;
  userId: string;
  createdAt: string | null;
  completedAt: string | null;
  notes: string | null;
  currentExerciseId: string | null;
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
    id: row.id,
    userId: row.userId,
    createdAt: row.createdAt,
    completedAt: row.completedAt,
    notes: row.notes,
    currentExerciseId: row.currentExerciseId,
    exercises: row.exercises.map((exercise) => {
      // supabase-js can't infer this embed is to-one from an untyped
      // query — at runtime PostgREST returns a single object here since
      // session_exercises.exercise_id -> exercises.id is many-to-one.
      let ex = exercise.exercise as unknown as { name: string };
      return {
        id: exercise.id,
        position: exercise.position,
        exerciseId: exercise.exerciseId,
        exerciseName: ex.name,
        settings: exercise.settings,
        sets: exercise.sets,
      };
    }),
  };
}

export async function getSessionWithSets(id: string): Promise<SessionWithSets | null> {
  let supabase = await createClient();
  let { data, error } = await supabase
    .from("sessions")
    .select(SESSION_WITH_SETS_SELECT)
    .eq("id", id)
    .order("position", { referencedTable: "session_exercises" })
    .order("performed_at", { referencedTable: "session_exercises.sets" })
    .maybeSingle();

  if (error) throw error;
  return data ? mapSessionWithSets(data as unknown as SessionWithSetsRow) : null;
}

export async function getSessionsWithSetsForUser(): Promise<SessionWithSets[]> {
  let supabase = await createClient();
  let { data, error } = await supabase
    .from("sessions")
    .select(SESSION_WITH_SETS_SELECT)
    .order("created_at", { ascending: false, nullsFirst: true })
    .order("position", { referencedTable: "session_exercises" })
    .order("performed_at", { referencedTable: "session_exercises.sets" });

  if (error) throw error;
  return ((data ?? []) as unknown as SessionWithSetsRow[]).map(mapSessionWithSets);
}

// Each exercise's latest date in one of the user's started sessions, other
// than this one. RLS limits session_exercises to the user's own sessions.
export async function getLastUsedDates(excludeSessionId: string): Promise<Record<string, string>> {
  let supabase = await createClient();
  let { data, error } = await supabase
    .from("session_exercises")
    .select("exerciseId:exercise_id, sessions!inner(createdAt:created_at)")
    .neq("session_id", excludeSessionId)
    .not("sessions.created_at", "is", null);

  if (error) throw error;
  let dates: Record<string, string> = {};
  for (let row of data ?? []) {
    let { createdAt } = row.sessions as unknown as { createdAt: string };
    if (!(dates[row.exerciseId] >= createdAt)) dates[row.exerciseId] = createdAt;
  }
  return dates;
}

export type LastPerformance = {
  performedAt: string;
  settings: string | null;
  sets: { weight: number | null; weightUnit: WeightUnit; reps: number | null }[];
};

// For each exercise id, the sets logged the last time it showed up in a
// *different* session — so "last time you did this" has something to
// compare against while designing or running the current one.
export async function getLastPerformances(
  exerciseIds: string[],
  excludeSessionId: string,
): Promise<Map<string, LastPerformance>> {
  if (exerciseIds.length === 0) return new Map();

  let supabase = await createClient();
  let { data, error } = await supabase
    .from("session_exercises")
    .select("exerciseId:exercise_id, settings, session:sessions(createdAt:created_at), sets(weight, weightUnit:weight_unit, reps)")
    .in("exercise_id", exerciseIds)
    .neq("session_id", excludeSessionId)
    .order("performed_at", { referencedTable: "sets" });

  if (error) throw error;

  let latestByExercise = new Map<string, LastPerformance>();
  for (let row of data ?? []) {
    if (row.sets.length === 0) continue;
    let session = row.session as unknown as { createdAt: string | null } | null;
    if (!session?.createdAt) continue;

    let current = latestByExercise.get(row.exerciseId);
    if (!current || session.createdAt > current.performedAt) {
      latestByExercise.set(row.exerciseId, { performedAt: session.createdAt, settings: row.settings, sets: row.sets });
    }
  }

  return latestByExercise;
}
