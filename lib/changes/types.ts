import type { WeightUnit } from "@/lib/weight-units";

export type ChangeStatus = "queued" | "sending" | "saved" | "failed" | "blocked";

export type ExerciseFields = {
  exerciseId: string;
  name: string;
  description: string | null;
  videoUrl: string | null;
  muscleGroups: string[];
  secondaryMuscleGroups: string[];
  parentExerciseId: string | null;
};

export type SetFields = {
  setId: string;
  sessionId: string;
  sessionExerciseId: string;
  weight: number | null;
  weightUnit: WeightUnit;
  reps: number | null;
};

export type ChangePayload =
  | { kind: "createSession"; sessionId: string; createdAt: string | null }
  | { kind: "updateSessionDate"; sessionId: string; createdAt: string }
  | { kind: "updateSessionNotes"; sessionId: string; notes: string | null }
  | { kind: "deleteSession"; sessionId: string }
  | ({ kind: "createExercise" } & ExerciseFields)
  | ({ kind: "updateExercise" } & ExerciseFields)
  | { kind: "deleteExercise"; exerciseId: string }
  | { kind: "mergeExercises"; sourceId: string; targetId: string; targetName: string }
  | {
      kind: "addSessionExercise";
      sessionExerciseId: string;
      sessionId: string;
      exerciseId: string;
      exerciseName: string;
      position: number;
    }
  | {
      kind: "changeSessionExercise";
      sessionExerciseId: string;
      sessionId: string;
      exerciseId: string;
      exerciseName: string;
    }
  | { kind: "updateExerciseSettings"; sessionExerciseId: string; sessionId: string; settings: string | null }
  | { kind: "updateExerciseNotes"; sessionExerciseId: string; sessionId: string; notes: string | null }
  | { kind: "removeSessionExercise"; sessionExerciseId: string; sessionId: string }
  // Session exercise ids in their new order; each takes its index as position.
  | { kind: "reorderSessionExercises"; sessionId: string; order: string[] }
  | ({ kind: "logSet"; performedAt: string } & SetFields)
  | ({ kind: "updateSet" } & SetFields)
  | { kind: "deleteSet"; setId: string; sessionId: string; sessionExerciseId: string }
  | { kind: "setCurrentExercise"; sessionId: string; sessionExerciseId: string | null }
  | { kind: "updateWeightUnit"; weightUnit: WeightUnit }
  | { kind: "updateHandle"; handle: string | null };

export type Change = {
  id: string;
  payload: ChangePayload;
  label: string;
  createdAt: string;
  status: ChangeStatus;
  error: string | null;
  attempts: number;
  savedAt: string | null;
};
