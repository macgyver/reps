"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChangeStatusMarker } from "@/components/change-status";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { applyToExercises, applyToSession } from "@/lib/changes/apply";
import { useChanges, useRefreshAfterSaved } from "@/lib/changes/hooks";
import { enqueue } from "@/lib/changes/store";
import type { ChangePayload } from "@/lib/changes/types";
import type { Exercise } from "@/lib/exercises/data";
import { isModalOpen, isTyping } from "@/lib/keyboard";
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
  let [pending, setPending] = useState<{ id: string; action: "change" } | null>(null);
  let [removing, setRemoving] = useState<number | null>(null);
  let removingExercise = removing === null ? null : session.exercises[removing];
  let removingSets = removingExercise?.sets.length ?? 0;
  let [confirmingDelete, setConfirmingDelete] = useState(false);
  let totalSets = session.exercises.reduce((n, e) => n + e.sets.length, 0);
  let router = useRouter();
  let [selected, setSelected] = useState<string | null>(null);
  let selectedIndex = session.exercises.findIndex((e) => e.id === selected);
  let [announcement, setAnnouncement] = useState("");

  function move(index: number, delta: number) {
    let target = index + delta;
    let exercise = session.exercises[index];
    if (!exercise || target < 0 || target >= session.exercises.length) return;
    let order = session.exercises.map((e) => e.id);
    [order[index], order[target]] = [order[target], order[index]];
    // Reordering the list can move the focused button's node, which blurs it.
    let focused = document.activeElement;
    requestAnimationFrame(() => focused instanceof HTMLElement && focused !== document.activeElement && focused.focus());
    enqueue(
      { kind: "reorderSessionExercises", sessionId: session.id, order },
      `Moved ${exercise.exerciseName} ${delta < 0 ? "up" : "down"}`,
    );
    setAnnouncement(`${exercise.exerciseName} moved to ${target + 1} of ${order.length}`);
  }

  // Arrow keys move the selected exercise; Escape deselects it.
  useEffect(() => {
    if (selectedIndex === -1) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || isTyping(e) || isModalOpen()) return;
      let delta = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
      if (e.key === "Escape") setSelected(null);
      else if (delta) move(selectedIndex, delta);
      else return;
      e.preventDefault();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  // Ref callback that restores focus to a row button once it remounts after
  // the row leaves its change mode.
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
    // Deferred so a confirm dialog has closed and the page isn't inert.
    requestAnimationFrame(() => (neighbor ? removeButtons.current.get(neighbor.id) : searchRef.current)?.focus());
    setRemoving(null);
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

    let lastPerformance = lastPerformances[exercise.exerciseId];
    let isSelected = exercise.id === selected;
    let last = session.exercises.length - 1;
    return (
      <>
        {last > 0 ? (
          <div className={styles.reorder}>
            <button
              type="button"
              className={styles.selectButton}
              aria-pressed={isSelected}
              aria-label={`Reorder ${exercise.exerciseName}`}
              title="Select to reorder"
              onClick={() => {
                setSelected(isSelected ? null : exercise.id);
                setAnnouncement("");
              }}
            >
              {/* Lucide's "hand" and "grab" icons (ISC): open, then closed when held. */}
              <svg className={styles.buttonIcon} viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d={
                    isSelected
                      ? "M18 11.5V9a2 2 0 0 0-4 0v1.4M14 10V8a2 2 0 0 0-4 0v2M10 9.9V9a2 2 0 0 0-4 0v5M6 14a2 2 0 0 0-4 0M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8 2 2 0 1 1 4 0"
                      : "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"
                  }
                />
              </svg>
            </button>
            {isSelected ? (
              <>
                <button
                  type="button"
                  className={`${styles.rowButton} ${styles.moveButton} ${styles.moveUp}`}
                  aria-label={`Move ${exercise.exerciseName} up`}
                  aria-keyshortcuts="ArrowUp"
                  aria-disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <svg className={styles.buttonIcon} viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 15 6-6 6 6" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`${styles.rowButton} ${styles.moveButton} ${styles.moveDown}`}
                  aria-label={`Move ${exercise.exerciseName} down`}
                  aria-keyshortcuts="ArrowDown"
                  aria-disabled={index === last}
                  onClick={() => move(index, 1)}
                >
                  <svg className={styles.buttonIcon} viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </>
            ) : null}
          </div>
        ) : null}
        <div className={styles.exerciseInfo}>
          <span>{exercise.exerciseName}</span> <ChangeStatusMarker entityId={exercise.id} />
          {sets ? <p className={styles.lastTime}>This session: {setCount(sets)}</p> : null}
          {lastPerformance ? (
            <p className={styles.lastTime}>
              Last time{isClient ? ` (${formatMonthDay(lastPerformance.performedAt)})` : null}: {formatSets(lastPerformance.sets, lastPerformance.settings)}
            </p>
          ) : null}
        </div>
        <div className={styles.rowControls}>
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
            }}
            className={styles.removeButton}
            aria-label={`Remove ${exercise.exerciseName}`}
            onClick={() => setRemoving(index)}
          >
            Remove
          </button>
        </div>
      </>
    );
  }

  return (
    <main className={styles.main}>
      <div className={styles.titleRow}>
        <h1>Design session</h1>
        <button type="button" className={styles.deleteButton} onClick={() => setConfirmingDelete(true)}>
          <svg className={styles.buttonIcon} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 5V3.5h4V5M3.5 7.5C6 5.5 18 5.5 20.5 7.5M5.5 9l1.3 11.1a1 1 0 0 0 1 .9h8.4a1 1 0 0 0 1-.9L18.5 9M9.5 11.5v7M12 11.5v7M14.5 11.5v7" />
          </svg>
          Delete session
        </button>
      </div>

      <ul className={styles.exerciseList}>
        {session.exercises.map((exercise, index) => (
          <li key={exercise.id} className={`${styles.exerciseRow} ${exercise.id === selected ? styles.selected : ""}`}>
            {renderRow(exercise, index)}
          </li>
        ))}
        {session.exercises.length === 0 ? (
          <li className={styles.empty}>No exercises yet.</li>
        ) : null}
      </ul>
      <p role="status" className={styles.srOnly}>{announcement}</p>

      <div className={styles.addCard}>
        <ExercisePicker searchRef={searchRef} label="Search exercises to add" exercises={exercises} lastUsed={lastUsed} onPick={add} />
        <Suggestions
          sessionId={session.id}
          exercises={exercises}
          inSession={new Set(session.exercises.map((e) => e.exerciseId))}
          onAdd={addExercise}
        />
      </div>

      {session.exercises.length > 0 ? (
        <Link href={`/sessions/${session.id}`} className={styles.startButton}>
          {session.createdAt ? "Back to session" : "Start session"}
        </Link>
      ) : null}

      <ConfirmDialog
        open={!!removingExercise}
        confirmLabel={removingSets ? "Remove and delete sets" : "Remove"}
        onConfirm={() => removing !== null && remove(removing)}
        onCancel={() => setRemoving(null)}
      >
        Remove {removingExercise?.exerciseName} from this session?
        {removingSets ? ` It has ${setCount(removingSets)}, which will be deleted.` : null}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmingDelete}
        confirmLabel="Delete session"
        onConfirm={deleteSession}
        onCancel={() => setConfirmingDelete(false)}
      >
        Delete this session{totalSets ? ` and its ${setCount(totalSets)}` : ""}? This can&apos;t be undone.
      </ConfirmDialog>
    </main>
  );
}
