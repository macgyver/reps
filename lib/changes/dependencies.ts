import type { Change, ChangePayload } from "./types";

type Refs = { creates: string[]; requires: string[]; writes: string[] };

function ids(...values: (string | null)[]): string[] {
  return values.filter((v) => v !== null);
}

export function getRefs(payload: ChangePayload): Refs {
  switch (payload.kind) {
    case "createSession":
      return { creates: [payload.sessionId], requires: [], writes: [] };
    case "updateSessionDate":
    case "updateSessionNotes":
    case "deleteSession":
      return { creates: [], requires: [payload.sessionId], writes: [payload.sessionId] };
    case "createExercise":
      return { creates: [payload.exerciseId], requires: ids(payload.parentExerciseId), writes: [] };
    case "updateExercise":
      return {
        creates: [],
        requires: ids(payload.exerciseId, payload.parentExerciseId),
        writes: [payload.exerciseId],
      };
    case "deleteExercise":
      return { creates: [], requires: [payload.exerciseId], writes: [payload.exerciseId] };
    case "mergeExercises":
      return {
        creates: [],
        requires: [payload.sourceId, payload.targetId],
        writes: [payload.sourceId, payload.targetId],
      };
    case "addSessionExercise":
      return {
        creates: [payload.sessionExerciseId],
        requires: [payload.sessionId, payload.exerciseId],
        writes: [],
      };
    case "changeSessionExercise":
      return {
        creates: [],
        requires: [payload.sessionExerciseId, payload.exerciseId],
        writes: [payload.sessionExerciseId],
      };
    case "updateExerciseSettings":
      return { creates: [], requires: [payload.sessionExerciseId], writes: [payload.sessionExerciseId] };
    case "removeSessionExercise":
      return {
        creates: [],
        requires: [payload.sessionExerciseId],
        writes: [payload.sessionExerciseId],
      };
    case "reorderSessionExercises":
      return { creates: [], requires: payload.order, writes: [`order:${payload.sessionId}`] };
    case "logSet":
      return { creates: [payload.setId], requires: [payload.sessionExerciseId], writes: [] };
    case "updateSet":
    case "deleteSet":
      return { creates: [], requires: [payload.setId], writes: [payload.setId] };
    // Navigation only orders against other writes to the current-exercise
    // pointer, so a failed one doesn't hold back unrelated session edits.
    case "setCurrentExercise":
      return { creates: [], requires: [payload.sessionId], writes: [`current:${payload.sessionId}`] };
    case "completeSession":
      return {
        creates: [],
        requires: [payload.sessionId],
        writes: [payload.sessionId, `current:${payload.sessionId}`],
      };
    case "updateWeightUnit":
      return { creates: [], requires: [], writes: ["weightUnit"] };
    case "updateHandle":
      return { creates: [], requires: [], writes: ["handle"] };
    // Kinds removed since a change was stored on this device.
    default:
      return { creates: [], requires: [], writes: [] };
  }
}

function overlaps(a: string[], b: string[]): boolean {
  return a.some((id) => b.includes(id));
}

export function isBlocked(change: Change, earlier: Change[]): boolean {
  let { requires, writes } = getRefs(change.payload);
  return earlier.some((other) => {
    if (other.status !== "failed" && other.status !== "blocked") return false;
    let theirs = getRefs(other.payload);
    return (
      overlaps(theirs.creates, requires) ||
      overlaps([...theirs.creates, ...theirs.writes], writes)
    );
  });
}

export function dependentsOf(changeId: string, changes: Change[]): Change[] {
  let start = changes.findIndex((c) => c.id === changeId);
  if (start === -1) return [];
  let created = new Set(getRefs(changes[start].payload).creates);
  let dependents: Change[] = [];
  for (let change of changes.slice(start + 1)) {
    let { requires, creates } = getRefs(change.payload);
    if (!requires.some((id) => created.has(id))) continue;
    dependents.push(change);
    creates.forEach((id) => created.add(id));
  }
  return dependents;
}
