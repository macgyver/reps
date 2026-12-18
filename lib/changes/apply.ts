import type { Exercise } from "@/lib/exercises/data";
import type { LoggedSet, Session, SessionExercise, SessionWithSets } from "@/lib/sessions/data";
import { getUserId, LOADED_AT } from "./store";
import type { WeightUnit } from "@/lib/weight-units";
import type { Change } from "./types";

type OverlayExercise = SessionExercise & { sets?: LoggedSet[] };

function pending(changes: Change[]) {
  return changes.filter((c) => c.status !== "saved" || (c.savedAt ?? "") >= LOADED_AT);
}

export function applyToSession<T extends Session | SessionWithSets>(session: T, changes: Change[]): T {
  let exercises: OverlayExercise[] = session.exercises;
  let result = { ...session } as T;

  for (let { payload: p } of pending(changes)) {
    if (p.kind === "deleteExercise") {
      exercises = exercises.filter((e) => e.exerciseId !== p.exerciseId);
      continue;
    }
    if (p.kind === "mergeExercises") {
      exercises = exercises.map((e) =>
        e.exerciseId === p.sourceId ? { ...e, exerciseId: p.targetId, exerciseName: p.targetName } : e,
      );
      continue;
    }
    if (!("sessionId" in p) || p.sessionId !== session.id) continue;

    if (p.kind === "updateSessionDate") {
      result.createdAt = p.createdAt;
    } else if (p.kind === "updateSessionNotes") {
      result.notes = p.notes;
    } else if (p.kind === "addSessionExercise") {
      if (exercises.some((e) => e.id === p.sessionExerciseId)) continue;
      exercises = [
        ...exercises,
        {
          id: p.sessionExerciseId,
          position: p.position,
          exerciseId: p.exerciseId,
          exerciseName: p.exerciseName,
          settings: null,
          sets: [],
        },
      ].sort((a, b) => a.position - b.position);
    } else if (p.kind === "changeSessionExercise") {
      exercises = exercises.map((e) =>
        e.id === p.sessionExerciseId ? { ...e, exerciseId: p.exerciseId, exerciseName: p.exerciseName } : e,
      );
    } else if (p.kind === "updateExerciseSettings") {
      exercises = exercises.map((e) => (e.id === p.sessionExerciseId ? { ...e, settings: p.settings } : e));
    } else if (p.kind === "removeSessionExercise") {
      exercises = exercises.filter((e) => e.id !== p.sessionExerciseId);
    } else if (p.kind === "reorderSessionExercises") {
      let positions = new Map(p.order.map((id, position) => [id, position]));
      exercises = exercises
        .map((e) => ({ ...e, position: positions.get(e.id) ?? e.position }))
        .sort((a, b) => a.position - b.position);
    } else if (p.kind === "logSet") {
      exercises = exercises.map((e) =>
        e.id !== p.sessionExerciseId || !e.sets || e.sets.some((s) => s.id === p.setId)
          ? e
          : {
              ...e,
              sets: [
                ...e.sets,
                {
                  id: p.setId,
                  performedAt: p.performedAt,
                  weight: p.weight,
                  weightUnit: p.weightUnit,
                  reps: p.reps,
                  notes: p.notes,
                },
              ],
            },
      );
    } else if (p.kind === "updateSet") {
      exercises = exercises.map((e) =>
        e.id !== p.sessionExerciseId || !e.sets
          ? e
          : {
              ...e,
              sets: e.sets.map((s) =>
                s.id === p.setId
                  ? { ...s, weight: p.weight, weightUnit: p.weightUnit, reps: p.reps, notes: p.notes }
                  : s,
              ),
            },
      );
    } else if (p.kind === "deleteSet") {
      exercises = exercises.map((e) =>
        e.id !== p.sessionExerciseId || !e.sets ? e : { ...e, sets: e.sets.filter((s) => s.id !== p.setId) },
      );
    } else if (p.kind === "setCurrentExercise") {
      result.currentExerciseId = p.sessionExerciseId;
    } else if (p.kind === "completeSession") {
      result.completedAt = p.completedAt;
      result.currentExerciseId = null;
    }
  }

  result.exercises = exercises as T["exercises"];
  return result;
}

export function applyToSessions(sessions: SessionWithSets[], changes: Change[]): SessionWithSets[] {
  let known = new Set(sessions.map((s) => s.id));
  let created: SessionWithSets[] = [];
  for (let { payload: p } of pending(changes)) {
    if (p.kind !== "createSession" || known.has(p.sessionId)) continue;
    known.add(p.sessionId);
    created.push({
      id: p.sessionId,
      userId: getUserId() ?? "",
      createdAt: p.createdAt,
      completedAt: null,
      notes: null,
      currentExerciseId: null,
      exercises: [],
    });
  }
  let deleted = new Set(pending(changes).flatMap(({ payload: p }) => (p.kind === "deleteSession" ? [p.sessionId] : [])));
  return [...created, ...sessions]
    .filter((s) => !deleted.has(s.id))
    .map((s) => applyToSession(s, changes))
    // Newest first, with not-yet-started (undated) sessions above them all.
    .sort((a, b) => (b.createdAt ?? "￿").localeCompare(a.createdAt ?? "￿"));
}

export function applyToWeightUnit(weightUnit: WeightUnit, changes: Change[]): WeightUnit {
  for (let { payload: p } of pending(changes)) if (p.kind === "updateWeightUnit") weightUnit = p.weightUnit;
  return weightUnit;
}

export function applyToHandle(handle: string | null, changes: Change[]): string | null {
  for (let { payload: p } of pending(changes)) if (p.kind === "updateHandle") handle = p.handle;
  return handle;
}

export function applyToExercises(exercises: Exercise[], changes: Change[]): Exercise[] {
  let list = exercises;
  for (let { payload: p } of pending(changes)) {
    if (p.kind === "createExercise") {
      if (list.some((e) => e.id === p.exerciseId)) continue;
      list = [
        ...list,
        {
          id: p.exerciseId,
          name: p.name,
          description: p.description,
          videoUrl: p.videoUrl,
          muscleGroups: p.muscleGroups,
          secondaryMuscleGroups: p.secondaryMuscleGroups ?? [],
          createdBy: getUserId() ?? "",
          parentExerciseId: p.parentExerciseId,
          parentExerciseName: null,
        },
      ];
    } else if (p.kind === "updateExercise") {
      list = list.map((e) =>
        e.id === p.exerciseId
          ? {
              ...e,
              name: p.name,
              description: p.description,
              videoUrl: p.videoUrl,
              muscleGroups: p.muscleGroups,
              secondaryMuscleGroups: p.secondaryMuscleGroups ?? [],
              parentExerciseId: p.parentExerciseId,
            }
          : e,
      );
    } else if (p.kind === "deleteExercise") {
      list = list
        .filter((e) => e.id !== p.exerciseId)
        .map((e) => (e.parentExerciseId === p.exerciseId ? { ...e, parentExerciseId: null } : e));
    } else if (p.kind === "mergeExercises") {
      let source = list.find((e) => e.id === p.sourceId);
      if (!source) continue;
      list = list
        .filter((e) => e !== source)
        .map((e) =>
          e.id === p.targetId
            ? {
                ...e,
                description: e.description ?? source.description,
                videoUrl: e.videoUrl ?? source.videoUrl,
                muscleGroups: e.muscleGroups.length ? e.muscleGroups : source.muscleGroups,
                secondaryMuscleGroups: e.secondaryMuscleGroups.length ? e.secondaryMuscleGroups : source.secondaryMuscleGroups,
                parentExerciseId:
                  e.parentExerciseId === p.sourceId
                    ? null
                    : (e.parentExerciseId ?? (source.parentExerciseId === p.targetId ? null : source.parentExerciseId)),
              }
            : e.parentExerciseId === p.sourceId
              ? { ...e, parentExerciseId: p.targetId }
              : e,
        );
    }
  }
  if (list === exercises) return list;

  let names = new Map(list.map((e) => [e.id, e.name]));
  return list
    .map((e) => ({
      ...e,
      parentExerciseName: e.parentExerciseId
        ? (names.get(e.parentExerciseId) ?? e.parentExerciseName)
        : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
