"use client";

import { useEffect, useId, useRef } from "react";
import { enqueue } from "@/lib/changes/store";
import { StepHeader } from "./run-session";
import styles from "./run-session.module.scss";

export function SessionNotes({
  sessionId,
  createdAt,
  notes,
  completed,
  firstExerciseName,
  onStart,
  focusHeading,
}: {
  sessionId: string;
  createdAt: string;
  notes: string | null;
  completed: boolean;
  firstExerciseName: string;
  onStart: () => void;
  focusHeading: boolean;
}) {
  let idPrefix = useId();
  let headingRef = useRef<HTMLHeadingElement>(null);
  let textareaRef = useRef<HTMLTextAreaElement>(null);
  let saved = useRef(notes);

  function save() {
    let value = textareaRef.current?.value.trim() || null;
    if (!textareaRef.current || value === saved.current) return;
    saved.current = value;
    enqueue({ kind: "updateSessionNotes", sessionId, notes: value }, value ? "Updated session notes" : "Cleared session notes");
  }

  function start() {
    save();
    onStart();
  }

  useEffect(() => {
    if (focusHeading) headingRef.current?.focus();
  }, [focusHeading]);

  // Blur doesn't fire when a phone backgrounds the app mid-typing.
  useEffect(() => {
    let saveIfHidden = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", saveIfHidden);
    return () => document.removeEventListener("visibilitychange", saveIfHidden);
  });

  return (
    <div className={styles.container}>
      <StepHeader sessionId={sessionId} createdAt={createdAt} completed={completed} label="Before you start" onPrev={null} onNext={start} />
      <h1 ref={headingRef} id={`${idPrefix}-heading`} tabIndex={-1} className={styles.exerciseName}>
        Session notes
      </h1>
      <div className={styles.form}>
        <div className={styles.field}>
          <textarea
            ref={textareaRef}
            aria-labelledby={`${idPrefix}-heading`}
            aria-describedby={`${idPrefix}-hint`}
            rows={6}
            defaultValue={notes ?? undefined}
            onBlur={save}
            className={styles.textarea}
          />
          <span id={`${idPrefix}-hint`} className={styles.hint}>
            Warm-up, goals, anything else. Only shown here, before your first exercise.
          </span>
        </div>
        <button type="button" className={styles.logButton} onClick={start}>
          Start with {firstExerciseName}
        </button>
      </div>
    </div>
  );
}
