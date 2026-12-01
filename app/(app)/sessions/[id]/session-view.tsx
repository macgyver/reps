"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useChanges } from "@/lib/changes/hooks";
import { applyToSession } from "@/lib/changes/apply";
import { enqueue } from "@/lib/changes/store";
import type { LastPerformance, SessionWithSets } from "@/lib/sessions/data";
import { CompletedSummary } from "./completed-summary";
import { RunSession, type FocusTarget } from "./run-session";
import styles from "./page.module.scss";

export function SessionView({
  session: serverSession,
  lastPerformances,
}: {
  session: SessionWithSets;
  lastPerformances: Record<string, LastPerformance>;
}) {
  let session = applyToSession(serverSession, useChanges());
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

  if (session.completedAt) return <CompletedSummary session={session} />;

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

  let currentIndex = Math.max(
    0,
    session.exercises.findIndex((exercise) => exercise.id === session.currentExerciseId),
  );
  let exercise = session.exercises[currentIndex];
  let prev = session.exercises[currentIndex - 1];
  let next = session.exercises[currentIndex + 1];

  function navigate(target: (typeof session.exercises)[number], focus: FocusTarget) {
    enqueue(
      { kind: "setCurrentExercise", sessionId: session.id, sessionExerciseId: target.id },
      `Moved to ${target.exerciseName}`,
    );
    setFocusTarget(focus);
  }

  function finish() {
    enqueue({ kind: "completeSession", sessionId: session.id, completedAt: new Date().toISOString() }, "Finished session");
  }

  return (
    <RunSession
      key={exercise.id}
      sessionId={session.id}
      createdAt={session.createdAt}
      exercise={exercise}
      position={currentIndex + 1}
      total={session.exercises.length}
      lastPerformance={lastPerformances[exercise.exerciseId] ?? null}
      onPrev={prev ? () => navigate(prev, "heading") : null}
      onNext={next ? (focus) => navigate(next, focus) : null}
      onFinish={finish}
      focusTarget={focusTarget}
    />
  );
}
