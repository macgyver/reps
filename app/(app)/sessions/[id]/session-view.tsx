"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useChanges } from "@/lib/changes/hooks";
import { applyToSession, applyToWeightUnit } from "@/lib/changes/apply";
import { enqueue } from "@/lib/changes/store";
import type { LastPerformance, SessionWithSets } from "@/lib/sessions/data";
import type { WeightUnit } from "@/lib/weight-units";
import { CompletedSummary } from "./completed-summary";
import { RunSession, type FocusTarget } from "./run-session";
import { SessionNotes } from "./session-notes";
import styles from "./page.module.scss";

export function SessionView({
  session: serverSession,
  lastPerformances,
  weightUnit,
  editing,
}: {
  session: SessionWithSets;
  lastPerformances: Record<string, LastPerformance>;
  weightUnit: WeightUnit;
  editing: boolean;
}) {
  let router = useRouter();
  let changes = useChanges();
  let session = applyToSession(serverSession, changes);
  let [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  let unstarted = !session.createdAt && session.exercises.length > 0;

  // Opening the run view is what starts a session, so that's when it gets
  // its date.
  let stamped = useRef(false);
  useEffect(() => {
    if (unstarted && !stamped.current) {
      stamped.current = true;
      enqueue({ kind: "updateSessionDate", sessionId: session.id, createdAt: new Date().toISOString() }, "Started session");
    }
  }, [unstarted, session.id]);

  if (session.completedAt && !editing) return <CompletedSummary session={session} />;

  if (session.exercises.length === 0) {
    return (
      <main className={styles.main}>
        <p>No exercises yet.</p>
        <Link href={`/sessions/${session.id}/design`} className={styles.editLink}>
          Add exercises
        </Link>
      </main>
    );
  }

  if (!session.createdAt) return null;

  function navigate(target: (typeof session.exercises)[number] | null, focus: FocusTarget) {
    enqueue(
      { kind: "setCurrentExercise", sessionId: session.id, sessionExerciseId: target?.id ?? null },
      target ? `Moved to ${target.exerciseName}` : "Moved to session notes",
    );
    setFocusTarget(focus);
  }

  function finish() {
    if (session.completedAt) return router.replace(`/sessions/${session.id}`);
    enqueue({ kind: "completeSession", sessionId: session.id, completedAt: new Date().toISOString() }, "Finished session");
  }

  if (!session.currentExerciseId) {
    return (
      <SessionNotes
        key="notes"
        sessionId={session.id}
        createdAt={session.createdAt}
        notes={session.notes}
        completed={!!session.completedAt}
        firstExerciseName={session.exercises[0].exerciseName}
        onStart={() => navigate(session.exercises[0], "heading")}
        focusHeading={focusTarget === "heading"}
      />
    );
  }

  let currentIndex = Math.max(
    0,
    session.exercises.findIndex((exercise) => exercise.id === session.currentExerciseId),
  );
  let exercise = session.exercises[currentIndex];
  let prev = session.exercises[currentIndex - 1];
  let next = session.exercises[currentIndex + 1];

  return (
    <RunSession
      key={exercise.id}
      sessionId={session.id}
      createdAt={session.createdAt}
      exercise={exercise}
      position={currentIndex + 1}
      total={session.exercises.length}
      lastPerformance={lastPerformances[exercise.exerciseId] ?? null}
      onPrev={() => navigate(prev ?? null, "heading")}
      onNext={next ? (focus) => navigate(next, focus) : null}
      onFinish={finish}
      completed={!!session.completedAt}
      focusTarget={focusTarget}
      preferredWeightUnit={applyToWeightUnit(weightUnit, changes)}
    />
  );
}
