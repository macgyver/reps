"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { ChangeStatusMarker } from "@/components/change-status";
import { ConfirmPanel } from "@/components/confirm-panel";
import { applyToExercises, applyToSession } from "@/lib/changes/apply";
import { useChanges, useRefreshAfterSaved } from "@/lib/changes/hooks";
import { enqueue } from "@/lib/changes/store";
import type { ChangePayload } from "@/lib/changes/types";
import type { Exercise } from "@/lib/exercises/data";
import type { LastPerformance, SessionExerciseWithSets, SessionWithSets } from "@/lib/sessions/data";
import { formatMonthDay, formatSets } from "@/lib/sessions/format";
import { useIsClient } from "@/lib/use-is-client";
import { ExercisePicker } from "./exercise-picker";
import { Suggestions } from "./suggestions";
import styles from "./page.module.scss";

const LAST_PERFORMANCE_KINDS: ChangePayload["kind"][] = ["addSessionExercise", "changeSessionExercise"];

function setCount(n: number) {
  return `${n} logged ${n === 1 ? "set" : "sets"}`;
}

export function DesignSessionView({
  session: serverSession,
  exercises: serverExercises,
  lastPerformances,
  lastUsed,
  renderId,
}: {
  session: SessionWithSets;
  exercises: Exercise[];
  lastPerformances: Record<string, LastPerformance>;
  lastUsed: Record<string, string>;
  renderId: string;
}) {
  let changes = useChanges();
  useRefreshAfterSaved(renderId, LAST_PERFORMANCE_KINDS);
  let isClient = useIsClient();
  let session = applyToSession(serverSession, changes);
  let exercises = applyToExercises(serverExercises, changes);
  let nextPosition = Math.max(-1, ...session.exercises.map((e) => e.position)) + 1;
  let removeButtons = useRef(new Map<string, HTMLButtonElement>());
  let searchRef = useRef<HTMLInputElement>(null);
  let refocus = useRef<string | null>(null);
  let warningId = useId();
  let [pending, setPending] = useState<{ id: string; action: "change" | "remove" } | null>(null);
  let [confirmingDelete, setConfirmingDelete] = useState(false);
  let totalSets = session.exercises.reduce((n, e) => n + e.sets.length, 0);
  let router = useRouter();

  // Ref callback that restores focus to a row button once it remounts after
  // the row leaves its change/remove mode.
  function focusOnMount(key: string) {
    return (button: HTMLButtonElement | null) => {
      if (!button || refocus.current !== key) return;
      refocus.current = null;
      button.focus();
    };
  }

  function closePending(focusKey: string) {
    refocus.current = focusKey;
    setPending(null);
  }

  function cancelDelete() {
    refocus.current = "deleteSession";
    setConfirmingDelete(false);
  }

  function deleteSession() {
    enqueue({ kind: "deleteSession", sessionId: session.id }, "Deleted session");
    router.push("/");
  }

  function addExercise(exerciseId: string, exerciseName: string) {
    enqueue(
      { kind: "addSessionExercise", sessionExerciseId: crypto.randomUUID(), sessionId: session.id, exerciseId, exerciseName, position: nextPosition },
      `Added ${exerciseName} to session`,
    );
  }

  function add(exerciseId: string, exerciseName: string) {
    addExercise(exerciseId, exerciseName);
    searchRef.current?.focus();
  }

  function replace(exercise: SessionExerciseWithSets, exerciseId: string, exerciseName: string) {
    enqueue(
      { kind: "changeSessionExercise", sessionExerciseId: exercise.id, sessionId: session.id, exerciseId, exerciseName },
      `Changed ${exercise.exerciseName} to ${exerciseName}`,
    );
    closePending(`change:${exercise.id}`);
  }

  function remove(index: number) {
    let exercise = session.exercises[index];
    let neighbor = session.exercises[index + 1] ?? session.exercises[index - 1];
    (neighbor ? removeButtons.current.get(neighbor.id) : searchRef.current)?.focus();
    setPending(null);
    enqueue(
      { kind: "removeSessionExercise", sessionExerciseId: exercise.id, sessionId: session.id },
      `Removed ${exercise.exerciseName} from session`,
    );
  }

  function renderRow(exercise: SessionExerciseWithSets, index: number) {
    let sets = exercise.sets.length;
    let action = pending?.id === exercise.id ? pending.action : null;

    if (action === "change") {
      return (
        <div className={styles.pendingPanel}>
          {sets ? (
            <p id={warningId} className={styles.warning}>
              {exercise.exerciseName} has {setCount(sets)}. They will move to the exercise you pick.
            </p>
          ) : null}
          <ExercisePicker
            label={`Replace ${exercise.exerciseName}`}
            describedBy={sets ? warningId : undefined}
            exercises={exercises.filter((e) => e.id !== exercise.exerciseId)}
            lastUsed={lastUsed}
            onPick={(id, name) => replace(exercise, id, name)}
            onEscape={() => closePending(`change:${exercise.id}`)}
            autoFocus
          />
          <div className={styles.pendingButtons}>
            <button type="button" className={styles.rowButton} onClick={() => closePending(`change:${exercise.id}`)}>
              Cancel
            </button>
          </div>
        </div>
      );
    }

    if (action === "remove") {
      return (
        <ConfirmPanel
          confirmLabel="Remove and delete sets"
          onConfirm={() => remove(index)}
          onCancel={() => closePending(`remove:${exercise.id}`)}
        >
          {exercise.exerciseName} has {setCount(sets)}. Removing it deletes them.
        </ConfirmPanel>
      );
    }

    let lastPerformance = lastPerformances[exercise.exerciseId];
    return (
      <>
        <div className={styles.exerciseInfo}>
          <span>{exercise.exerciseName}</span> <ChangeStatusMarker entityId={exercise.id} />
          {sets ? <p className={styles.lastTime}>This session: {setCount(sets)}</p> : null}
          {lastPerformance ? (
            <p className={styles.lastTime}>
              Last time{isClient ? ` (${formatMonthDay(lastPerformance.performedAt)})` : null}: {formatSets(lastPerformance.sets, lastPerformance.settings)}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          ref={focusOnMount(`change:${exercise.id}`)}
          className={styles.rowButton}
          aria-label={`Change ${exercise.exerciseName}`}
          onClick={() => setPending({ id: exercise.id, action: "change" })}
        >
          Change
        </button>
        <button
          type="button"
          ref={(button) => {
            if (button) removeButtons.current.set(exercise.id, button);
            else removeButtons.current.delete(exercise.id);
            focusOnMount(`remove:${exercise.id}`)(button);
          }}
          className={styles.removeButton}
          aria-label={`Remove ${exercise.exerciseName}`}
          onClick={() => (sets ? setPending({ id: exercise.id, action: "remove" }) : remove(index))}
        >
          Remove
        </button>
      </>
    );
  }

  return (
    <main className={styles.main}>
      <h1>Design session</h1>

      <ul className={styles.exerciseList}>
        {session.exercises.map((exercise, index) => (
          <li key={exercise.id} className={styles.exerciseRow}>
            {renderRow(exercise, index)}
          </li>
        ))}
        {session.exercises.length === 0 ? (
          <li className={styles.empty}>No exercises yet.</li>
        ) : null}
      </ul>

      <ExercisePicker searchRef={searchRef} label="Search exercises to add" exercises={exercises} lastUsed={lastUsed} onPick={add} />

      <Suggestions
        sessionId={session.id}
        exercises={exercises}
        inSession={new Set(session.exercises.map((e) => e.exerciseId))}
        onAdd={addExercise}
      />

      {session.exercises.length > 0 ? (
        <Link href={`/sessions/${session.id}${session.completedAt ? "?edit" : ""}`} className={styles.startButton}>
          {session.completedAt ? "Back to session" : "Start session"}
        </Link>
      ) : null}

      <div className={styles.deleteSection}>
        {confirmingDelete ? (
          <ConfirmPanel confirmLabel="Delete session" onConfirm={deleteSession} onCancel={cancelDelete}>
            Delete this session{totalSets ? ` and its ${setCount(totalSets)}` : ""}? This can&apos;t be undone.
          </ConfirmPanel>
        ) : (
          <button type="button" ref={focusOnMount("deleteSession")} className={styles.deleteButton} onClick={() => setConfirmingDelete(true)}>
            Delete session
          </button>
        )}
      </div>
    </main>
  );
}
