"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ChangeStatusMarker } from "@/components/change-status";
import { ConfirmPanel } from "@/components/confirm-panel";
import { KeyHint } from "@/components/key-hint";
import { enqueue } from "@/lib/changes/store";
import { optionalText, parseNumber } from "@/lib/form";
import type { LastPerformance, LoggedSet, SessionExerciseWithSets } from "@/lib/sessions/data";
import { formatMonthDay, formatSet, formatSets } from "@/lib/sessions/format";
import { useIsClient } from "@/lib/use-is-client";
import { isWeightUnit, WEIGHT_UNITS, type WeightUnit } from "@/lib/weight-units";
import { SessionDateEditor } from "./session-date-editor";
import styles from "./run-session.module.scss";

export type FocusTarget = "heading" | "settings";

export function StepHeader({
  sessionId,
  createdAt,
  completed,
  label,
  onPrev,
  onNext,
}: {
  sessionId: string;
  createdAt: string;
  completed: boolean;
  label: string;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
}) {
  return (
    <>
      <div className={styles.topRow}>
        <SessionDateEditor sessionId={sessionId} createdAt={createdAt} />
        <span className={styles.topLinks}>
          {completed ? (
            <Link href={`/sessions/${sessionId}`} className={styles.editLink}>
              View session
            </Link>
          ) : null}
          <Link href={`/sessions/${sessionId}/design`} className={styles.editLink}>
            Edit session
          </Link>
        </span>
      </div>
      <nav className={styles.stepNav} aria-label="Session steps">
        <button
          type="button"
          className={styles.stepButton}
          aria-label="Previous step"
          disabled={!onPrev}
          onClick={onPrev ?? undefined}
        >
          <svg className={styles.chevron} viewBox="0 0 10 16" aria-hidden="true">
            <path d="M7.5 2.5 2.5 8l5 5.5" />
          </svg>
          Previous
        </button>
        <p className={styles.positionLabel}>{label}</p>
        <button
          type="button"
          className={`${styles.stepButton} ${styles.stepNext}`}
          aria-label="Next step"
          disabled={!onNext}
          onClick={onNext ?? undefined}
        >
          Next
          <svg className={styles.chevron} viewBox="0 0 10 16" aria-hidden="true">
            <path d="m2.5 2.5 5 5.5-5 5.5" />
          </svg>
        </button>
      </nav>
    </>
  );
}

export function RunSession({
  sessionId,
  createdAt,
  exercise,
  position,
  total,
  lastPerformance,
  onPrev,
  onNext,
  onFinish,
  completed,
  focusTarget,
  preferredWeightUnit,
}: {
  sessionId: string;
  createdAt: string;
  exercise: SessionExerciseWithSets;
  position: number;
  total: number;
  lastPerformance: LastPerformance | null;
  onPrev: (() => void) | null;
  onNext: ((focus: FocusTarget) => void) | null;
  onFinish: () => void;
  completed: boolean;
  focusTarget: FocusTarget | null;
  preferredWeightUnit: WeightUnit;
}) {
  let headingRef = useRef<HTMLHeadingElement>(null);
  let settingsRef = useRef<HTMLInputElement>(null);
  let moveOnRef = useRef<HTMLButtonElement>(null);
  let weightRef = useRef<HTMLInputElement>(null);
  let idPrefix = useId();
  useEffect(() => {
    (focusTarget === "settings" ? settingsRef : focusTarget === "heading" ? headingRef : null)?.current?.focus();
  }, [focusTarget]);

  let [formKey, setFormKey] = useState(0);
  // Each save remounts the form for the next set; start it at the weight.
  useEffect(() => {
    if (formKey) weightRef.current?.focus();
  }, [formKey]);
  let isClient = useIsClient();
  let [editingSet, setEditingSet] = useState<LoggedSet | null>(null);
  let [deletingSetId, setDeletingSetId] = useState<string | null>(null);
  let deleteButtons = useRef(new Map<string, HTMLButtonElement>());

  function saveSet(formData: FormData) {
    let settings = optionalText(formData, "settings");
    if (settings !== exercise.settings) {
      enqueue(
        { kind: "updateExerciseSettings", sessionId, sessionExerciseId: exercise.id, settings },
        settings ? `Set ${exercise.exerciseName} settings to ${settings}` : `Cleared ${exercise.exerciseName} settings`,
      );
    }
    let unit = formData.get("weightUnit");
    let fields = {
      sessionId,
      sessionExerciseId: exercise.id,
      weight: parseNumber(formData, "weight"),
      weightUnit: isWeightUnit(unit) ? unit : defaultUnit,
      reps: parseNumber(formData, "reps"),
      notes: optionalText(formData, "notes"),
    };
    let summary = `${formatSet(fields)} · ${exercise.exerciseName}`;
    if (editingSet) {
      enqueue({ kind: "updateSet", setId: editingSet.id, ...fields }, `Updated set to ${summary}`);
    } else {
      let performedAt = new Date().toISOString();
      enqueue({ kind: "logSet", setId: crypto.randomUUID(), performedAt, ...fields }, `Logged ${summary}`);
    }
    setEditingSet(null);
    setFormKey((k) => k + 1);
  }

  function saveSetAndMoveOn(formData: FormData) {
    saveSet(formData);
    if (onNext) onNext("settings");
    else onFinish();
  }

  function handleFormKeyDown(event: React.KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Enter" || !event.shiftKey || !moveOnRef.current) return;
    if (event.target instanceof HTMLTextAreaElement) return;
    event.preventDefault();
    event.currentTarget.requestSubmit(moveOnRef.current);
  }

  function startEditingSet(set: LoggedSet) {
    setEditingSet(set);
  }

  function cancelEditingSet() {
    setEditingSet(null);
  }

  function deleteSet(set: LoggedSet) {
    setDeletingSetId(null);
    weightRef.current?.focus();
    enqueue(
      { kind: "deleteSet", setId: set.id, sessionId, sessionExerciseId: exercise.id },
      `Deleted ${formatSet(set)} · ${exercise.exerciseName}`,
    );
  }

  function cancelDeletingSet(set: LoggedSet) {
    setDeletingSetId(null);
    // After the panel unmounts and the row's buttons are back.
    requestAnimationFrame(() => deleteButtons.current.get(set.id)?.focus());
  }

  function renderSetRow(set: LoggedSet, index: number) {
    let label = `set ${index + 1}, ${formatSet(set)}`;
    if (deletingSetId === set.id) {
      return (
        <li key={set.id}>
          <ConfirmPanel confirmLabel="Delete set" onConfirm={() => deleteSet(set)} onCancel={() => cancelDeletingSet(set)}>
            Delete {label}?
          </ConfirmPanel>
        </li>
      );
    }
    return (
      <li key={set.id} className={styles.previousSetRow}>
        <span className={styles.previousSetIndex}>Set {index + 1}</span>
        <span>{formatSet(set)}</span>
        {set.notes ? <span className={styles.previousSetNotes}>{set.notes}</span> : null}
        <ChangeStatusMarker entityId={set.id} />
        <span className={styles.setActions}>
          <button
            type="button"
            className={styles.editSetButton}
            aria-label={`Edit ${label}`}
            onClick={() => startEditingSet(set)}
          >
            Edit
          </button>
          <button
            ref={(el) => {
              if (el) deleteButtons.current.set(set.id, el);
              else deleteButtons.current.delete(set.id);
            }}
            type="button"
            className={styles.deleteSetButton}
            aria-label={`Delete ${label}`}
            onClick={() => setDeletingSetId(set.id)}
          >
            Delete
          </button>
        </span>
      </li>
    );
  }

  // While editing a set, split the summary list around it so the form takes
  // that set's place in the order, instead of always trailing at the end.
  let editingIndex = editingSet ? exercise.sets.findIndex((set) => set.id === editingSet.id) : -1;
  let setsBeforeForm = editingIndex === -1 ? exercise.sets : exercise.sets.slice(0, editingIndex);
  let setsAfterForm = editingIndex === -1 ? [] : exercise.sets.slice(editingIndex + 1);
  let previous = exercise.sets.at(-1) ?? lastPerformance?.sets.at(-1);
  let defaultUnit = editingSet?.weightUnit ?? previous?.weightUnit ?? preferredWeightUnit;

  return (
    <div className={styles.container}>
      <StepHeader
        sessionId={sessionId}
        createdAt={createdAt}
        completed={completed}
        label={`Exercise ${position} of ${total}`}
        onPrev={onPrev}
        onNext={onNext ? () => onNext("heading") : null}
      />
      <div className={styles.exerciseHeader}>
        <h1 ref={headingRef} id={`${idPrefix}-heading`} tabIndex={-1} className={styles.exerciseName}>{exercise.exerciseName}</h1>
        <Link href={`/exercises/${exercise.exerciseId}`} className={styles.editLink}>
          View exercise
        </Link>
      </div>
      {lastPerformance ? (
        <p className={styles.lastTime}>
          Last time{isClient ? ` (${formatMonthDay(lastPerformance.performedAt)})` : null}: {formatSets(lastPerformance.sets, null)}
        </p>
      ) : null}
      {lastPerformance?.settings ? (
        <p className={styles.lastTime}>Last time settings: {lastPerformance.settings}</p>
      ) : null}

      {setsBeforeForm.length > 0 ? (
        <ul className={styles.previousSets}>
          {setsBeforeForm.map((set, i) => renderSetRow(set, i))}
        </ul>
      ) : null}

      <form key={editingSet ? `edit-${editingSet.id}` : `new-${formKey}`} action={saveSet} onKeyDown={handleFormKeyDown} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor={`${idPrefix}-input`}>Settings</label>
          <input
            ref={settingsRef}
            id={`${idPrefix}-input`}
            name="settings"
            defaultValue={(exercise.settings ?? lastPerformance?.settings) ?? undefined}
            aria-describedby={`${idPrefix}-heading ${idPrefix}-hint`}
            className={styles.settingsInput}
          />
          <span id={`${idPrefix}-hint`} className={styles.hint}>
            Seat, pin, grip… applies to every set of this exercise.
          </span>
        </div>
        <fieldset className={styles.fieldset}>
          <legend className={styles.setLegend}>
            Set {editingSet ? editingIndex + 1 : exercise.sets.length + 1}
          </legend>
          <div className={styles.weightRow}>
            <fieldset className={styles.unitGroup}>
              <legend className={styles.srOnly}>Weight unit</legend>
              {WEIGHT_UNITS.map((unit) => (
                <label key={unit} className={styles.unitOption}>
                  <input type="radio" name="weightUnit" value={unit} defaultChecked={unit === defaultUnit} required />
                  {unit}
                </label>
              ))}
            </fieldset>
            <label className={styles.field}>
              Weight
              <input
                ref={weightRef}
                name="weight"
                type="number"
                step="any"
                inputMode="decimal"
                defaultValue={(editingSet ? editingSet.weight : previous?.weight) ?? undefined}
                className={styles.input}
              />
            </label>
          </div>
          <label className={styles.field}>
            Reps
            <input
              name="reps"
              type="number"
              inputMode="numeric"
              defaultValue={editingSet?.reps ?? undefined}
              className={styles.input}
            />
          </label>
          <label className={styles.field}>
            Notes
            <textarea
              name="notes"
              rows={2}
              defaultValue={editingSet?.notes ?? undefined}
              className={styles.textarea}
            />
          </label>
        </fieldset>

        <div className={styles.formButtons}>
          <button type="submit" className={styles.logButton} aria-keyshortcuts="Enter">
            {editingSet ? "Update set" : "Log set"}
            <KeyHint className={styles.keyHint} />
          </button>
          {editingSet ? (
            <button type="button" className={styles.cancelEditButton} onClick={cancelEditingSet}>
              Cancel
            </button>
          ) : null}
        </div>
        {editingSet ? null : (
          <button
            ref={moveOnRef}
            type="submit"
            formAction={saveSetAndMoveOn}
            className={styles.logAndCompleteButton}
            aria-keyshortcuts="Shift+Enter"
          >
            {onNext ? "Log set and go to next exercise" : completed ? "Log set and finish editing" : "Log set and finish session"}
            <KeyHint shift className={styles.keyHint} />
          </button>
        )}
      </form>

      {setsAfterForm.length > 0 || editingSet ? (
        <ul className={styles.previousSets}>
          {setsAfterForm.map((set, i) => renderSetRow(set, editingIndex + 1 + i))}
          {editingSet ? (
            <li className={styles.previousSetRow}>
              <span className={styles.previousSetIndex}>Set {exercise.sets.length + 1}</span>
              <span className={styles.previousSetPlaceholder}>New set</span>
              <span className={styles.setActions}>
                <button type="button" className={styles.editSetButton} onClick={cancelEditingSet}>
                  Add
                </button>
              </span>
            </li>
          ) : null}
        </ul>
      ) : null}

      {onNext ? null : (
        <div className={styles.navRow}>
          <button type="button" className={styles.completeButton} onClick={onFinish}>
            {completed ? "Done editing" : "Finish session"}
          </button>
        </div>
      )}
    </div>
  );
}
