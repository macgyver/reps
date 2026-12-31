"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ChangeStatusMarker } from "@/components/change-status";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { KeyHint } from "@/components/key-hint";
import { enqueue } from "@/lib/changes/store";
import { optionalText, parseNumber } from "@/lib/form";
import { isModalOpen, isTyping } from "@/lib/keyboard";
import { BARBELL, implementFor, implementLabel, plateHint } from "@/lib/plates";
import type { LastPerformance, LoggedSet, SessionExerciseWithSets } from "@/lib/sessions/data";
import { formatMonthDay, formatSet, formatSets } from "@/lib/sessions/format";
import { useIsClient } from "@/lib/use-is-client";
import { isWeightUnit, WEIGHT_UNITS, type WeightUnit } from "@/lib/weight-units";
import { SessionDateEditor } from "./session-date-editor";
import styles from "./run-session.module.scss";

export type FocusTarget = "heading" | "weight";

export function StepHeader({
  sessionId,
  createdAt,
  label,
  onPrev,
  onNext,
}: {
  sessionId: string;
  createdAt: string;
  label: string;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
}) {
  // J and K (vim's down/up) step through exercises outside text fields, and
  // with Alt/Option even mid-typing. macOS Option can report as AltGraph, and
  // turns J/K into ∆/˚, so match the modifier either way and the key or that character.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      let option = e.altKey || e.getModifierState("AltGraph");
      if (e.metaKey || e.shiftKey || isModalOpen()) return;
      if (e.ctrlKey && !e.getModifierState("AltGraph")) return;
      if (!option && isTyping(e)) return;
      let next = e.code === "KeyJ" || e.key === "∆";
      let prev = e.code === "KeyK" || e.key === "˚";
      let action = next ? onNext : prev ? onPrev : undefined;
      if (action === undefined) return;
      e.preventDefault();
      action?.();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  return (
    <>
      <div className={styles.topRow}>
        <SessionDateEditor sessionId={sessionId} createdAt={createdAt} />
        <span className={styles.topLinks}>
          <Link href={`/sessions/${sessionId}?summary`} className={styles.editLink}>
            View session
          </Link>
          <Link href={`/sessions/${sessionId}/design`} className={styles.editLink}>
            Design session
          </Link>
        </span>
      </div>
      <nav className={styles.stepNav} aria-label="Session steps">
        <button
          type="button"
          className={styles.stepButton}
          aria-label="Previous step"
          aria-keyshortcuts="K Alt+K"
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
          aria-keyshortcuts="J Alt+J"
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
  focusTarget: FocusTarget | null;
  preferredWeightUnit: WeightUnit;
}) {
  let headingRef = useRef<HTMLHeadingElement>(null);
  let moveOnRef = useRef<HTMLButtonElement>(null);
  let weightRef = useRef<HTMLInputElement>(null);
  let idPrefix = useId();
  useEffect(() => {
    (focusTarget === "weight" ? weightRef : focusTarget === "heading" ? headingRef : null)?.current?.focus();
  }, [focusTarget]);

  let [formKey, setFormKey] = useState(0);
  let isClient = useIsClient();
  let [editingSet, setEditingSet] = useState<LoggedSet | null>(null);
  // Saving, editing or cancelling remounts the form; start it at the weight.
  let formChanged = useRef(false);
  useEffect(() => {
    if (formChanged.current) weightRef.current?.focus();
    formChanged.current = true;
  }, [formKey, editingSet]);
  let [deleting, setDeleting] = useState<{ set: LoggedSet; label: string } | null>(null);
  let [typed, setTyped] = useState<{ form: string; weight: number | null; unit: WeightUnit } | null>(null);
  let [showPlates, setShowPlates] = useState(false);

  function saveSet(formData: FormData) {
    let settings = optionalText(formData, "settings");
    if (settings !== exercise.settings) {
      enqueue(
        { kind: "updateExerciseSettings", sessionId, sessionExerciseId: exercise.id, settings },
        settings ? `Set ${exercise.exerciseName} settings to ${settings}` : `Cleared ${exercise.exerciseName} settings`,
      );
    }
    let notes = optionalText(formData, "notes");
    if (notes !== exercise.notes) {
      enqueue(
        { kind: "updateExerciseNotes", sessionId, sessionExerciseId: exercise.id, notes },
        notes ? `Updated ${exercise.exerciseName} notes` : `Cleared ${exercise.exerciseName} notes`,
      );
    }
    let unit = formData.get("weightUnit");
    let fields = {
      sessionId,
      sessionExerciseId: exercise.id,
      weight: parseNumber(formData, "weight"),
      weightUnit: isWeightUnit(unit) ? unit : defaultUnit,
      reps: parseNumber(formData, "reps"),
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
    if (onNext) onNext("weight");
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

  function deleteSet() {
    if (!deleting) return;
    setDeleting(null);
    // Once the dialog has closed and the page is no longer inert.
    requestAnimationFrame(() => weightRef.current?.focus());
    enqueue(
      { kind: "deleteSet", setId: deleting.set.id, sessionId, sessionExerciseId: exercise.id },
      `Deleted ${formatSet(deleting.set)} · ${exercise.exerciseName}`,
    );
  }

  function renderSetRow(set: LoggedSet, index: number) {
    let label = `set ${index + 1}, ${formatSet(set)}`;
    return (
      <li key={set.id} className={styles.previousSetRow}>
        <span className={styles.previousSetLabel}>
          <span className={styles.previousSetIndex}>Set {index + 1}</span>
          <span>{formatSet(set)}</span>
          <ChangeStatusMarker entityId={set.id} />
        </span>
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
            type="button"
            className={styles.deleteSetButton}
            aria-label={`Delete ${label}`}
            onClick={() => setDeleting({ set, label })}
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
  let defaultWeight = (editingSet ? editingSet.weight : previous?.weight) ?? null;
  // The form remounts per set, so what was typed only counts for this one.
  let formId = editingSet ? `edit-${editingSet.id}` : `new-${formKey}`;
  let current = typed?.form === formId ? typed : { weight: defaultWeight, unit: defaultUnit };
  // Barbell, Smith and leg press exercises always show plates; anything else
  // can ask for a barbell breakdown.
  let implement = implementFor(exercise.exerciseName);
  let platesShown = !!implement || showPlates;
  let plates = platesShown ? plateHint(implement ?? BARBELL, current.weight, current.unit) : null;

  return (
    <div className={styles.container}>
      <ConfirmDialog open={!!deleting} confirmLabel="Delete set" onConfirm={deleteSet} onCancel={() => setDeleting(null)}>
        Delete {deleting?.label}?
      </ConfirmDialog>
      <StepHeader
        sessionId={sessionId}
        createdAt={createdAt}
        label={`Exercise ${position} of ${total}`}
        onPrev={onPrev}
        onNext={onNext ? () => onNext("weight") : null}
      />
      <div className={styles.exerciseHeader}>
        <h1 ref={headingRef} id={`${idPrefix}-heading`} tabIndex={-1} className={styles.exerciseName}>{exercise.exerciseName}</h1>
        <Link href={`/exercises/${exercise.exerciseId}`} className={styles.editLink}>
          View exercise
        </Link>
      </div>
      {lastPerformance ? (
        <div className={styles.lastTime}>
          <p>
            <strong>Last time</strong>
            {isClient ? ` (${formatMonthDay(lastPerformance.performedAt)})` : null}
          </p>
          {lastPerformance.settings ? <p>Settings: {lastPerformance.settings}</p> : null}
          <p>{formatSets(lastPerformance.sets, null)}</p>
          {lastPerformance.notes ? <p>Notes: {lastPerformance.notes}</p> : null}
        </div>
      ) : null}

      {setsBeforeForm.length > 0 ? (
        <ul className={styles.previousSets}>
          {setsBeforeForm.map((set, i) => renderSetRow(set, i))}
        </ul>
      ) : null}

      <form
        key={formId}
        action={saveSet}
        onKeyDown={handleFormKeyDown}
        onInput={(e) => {
          let data = new FormData(e.currentTarget);
          let unit = data.get("weightUnit");
          setTyped({ form: formId, weight: parseNumber(data, "weight"), unit: isWeightUnit(unit) ? unit : defaultUnit });
        }}
        className={`${styles.form} ${styles.setForm}`}
      >
        <div className={styles.field}>
          <label htmlFor={`${idPrefix}-input`}>Settings</label>
          <input
            id={`${idPrefix}-input`}
            name="settings"
            defaultValue={(exercise.sets.length ? exercise.settings : lastPerformance?.settings) ?? undefined}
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
                defaultValue={defaultWeight ?? undefined}
                aria-describedby={`${idPrefix}-heading${plates ? ` ${idPrefix}-plates` : ""}`}
                className={styles.input}
              />
            </label>
          </div>
          {implement ? (
            plates ? (
              <p id={`${idPrefix}-plates`} className={styles.plates}>
                {plates}
              </p>
            ) : null
          ) : (
            <div className={styles.platesRow}>
              <button
                type="button"
                className={styles.platesButton}
                aria-expanded={showPlates}
                aria-controls={`${idPrefix}-plates`}
                onClick={() => setShowPlates(!showPlates)}
              >
                Barbell plates
              </button>
              <p id={`${idPrefix}-plates`} className={styles.plates} hidden={!showPlates}>
                {plates ?? `Enter a weight over the ${implementLabel(BARBELL, current.unit)}.`}
              </p>
            </div>
          )}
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
        </fieldset>
        <label className={styles.field}>
          Notes
          <textarea
            name="notes"
            rows={2}
            defaultValue={exercise.notes ?? undefined}
            className={styles.textarea}
          />
        </label>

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
            {onNext ? "Log set and go to next exercise" : "Log set and view session"}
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
            View session
          </button>
        </div>
      )}
    </div>
  );
}
