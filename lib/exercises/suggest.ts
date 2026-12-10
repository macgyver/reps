import type { SupabaseClient } from "@supabase/supabase-js";
import { MUSCLE_GROUPS } from "@/components/muscle-group-picker";
import type { Exercise } from "./data";

const STALE_DAYS = 14;
const OFTEN = 3;
const PER_KIND = 3;

export type Use = { exerciseId: string; sessionId: string; date: string };
export type Suggestion = { exercise: Exercise; reason: string };

// Every use of an exercise in the caller's other started sessions (RLS).
export async function fetchUses(supabase: SupabaseClient, excludeSessionId: string): Promise<Use[]> {
  let { data, error } = await supabase
    .from("session_exercises")
    .select("exerciseId:exercise_id, sessionId:session_id, sessions!inner(createdAt:created_at)")
    .neq("session_id", excludeSessionId)
    .not("sessions.created_at", "is", null);

  if (error) throw error;
  return (data ?? []).map((row) => ({
    exerciseId: row.exerciseId,
    sessionId: row.sessionId,
    date: (row.sessions as unknown as { createdAt: string }).createdAt,
  }));
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

// Two kinds, a few each: favorites (in OFTEN+ sessions) not done in
// STALE_DAYS, then exercises whose primary groups fill gaps left by this
// session and the most recent one, picked greedily to cover the most.
export function suggestExercises(
  exercises: Exercise[],
  inSession: Set<string>,
  uses: Use[],
  formatDate: (isoDate: string) => string,
): Suggestion[] {
  let sessionsByExercise = new Map<string, Set<string>>();
  let lastDate = new Map<string, string>();
  let latest: Use | undefined;
  for (let use of uses) {
    sessionsByExercise.set(use.exerciseId, (sessionsByExercise.get(use.exerciseId) ?? new Set()).add(use.sessionId));
    if (!(lastDate.get(use.exerciseId)! >= use.date)) lastDate.set(use.exerciseId, use.date);
    if (!latest || use.date > latest.date) latest = use;
  }
  let count = (id: string) => sessionsByExercise.get(id)?.size ?? 0;
  let byId = new Map(exercises.map((e) => [e.id, e]));
  let picked = new Set(inSession);
  let suggestions: Suggestion[] = [];

  let staleBefore = new Date(Date.now() - STALE_DAYS * 86_400_000).toISOString();
  let favorites = exercises
    .filter((e) => !picked.has(e.id) && count(e.id) >= OFTEN && lastDate.get(e.id)! < staleBefore)
    .sort((a, b) => count(b.id) - count(a.id))
    .slice(0, PER_KIND);
  for (let exercise of favorites) {
    picked.add(exercise.id);
    suggestions.push({
      exercise,
      reason: `Done in ${plural(count(exercise.id), "session")}, last on ${formatDate(lastDate.get(exercise.id)!)}`,
    });
  }

  let recent = uses.filter((u) => u.sessionId === latest?.sessionId).map((u) => u.exerciseId);
  let covered = new Set(
    [...inSession, ...recent].flatMap((id) => [...(byId.get(id)?.muscleGroups ?? []), ...(byId.get(id)?.secondaryMuscleGroups ?? [])]),
  );
  let label = new Map<string, string>(MUSCLE_GROUPS.map((g) => [g.key, g.label]));
  for (let i = 0; i < PER_KIND; i++) {
    let best: { exercise: Exercise; fills: string[] } | null = null;
    for (let exercise of exercises) {
      if (picked.has(exercise.id)) continue;
      let fills = exercise.muscleGroups.filter((g) => !covered.has(g));
      if (!fills.length) continue;
      if (!best || fills.length > best.fills.length || (fills.length === best.fills.length && count(exercise.id) > count(best.exercise.id))) {
        best = { exercise, fills };
      }
    }
    if (!best) break;
    picked.add(best.exercise.id);
    best.fills.forEach((g) => covered.add(g));
    suggestions.push({
      exercise: best.exercise,
      reason: `Works ${best.fills.map((g) => label.get(g) ?? g).join(", ")}, not in this or your last session`,
    });
  }

  return suggestions;
}
