"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ConfirmPanel } from "@/components/confirm-panel";
import buttonStyles from "@/components/submit-button.module.scss";
import { MuscleGroupPicker } from "@/components/muscle-group-picker";
import { ParentExercisePicker } from "@/components/parent-exercise-picker";
import { SubmitButton } from "@/components/submit-button";
import { applyToExercises } from "@/lib/changes/apply";
import { useChanges } from "@/lib/changes/hooks";
import { enqueue } from "@/lib/changes/store";
import type { Exercise } from "@/lib/exercises/data";
import { findSimilarExercise } from "@/lib/exercises/similar";
import { exerciseFields, failureMessage } from "../exercise-fields";
import styles from "../form.module.scss";

export function NewExerciseForm({ exercises: serverExercises }: { exercises: Exercise[] }) {
  let router = useRouter();
  let exercises = applyToExercises(serverExercises, useChanges());
  let [error, setError] = useState<string | null>(null);
  let [name, setName] = useState("");
  let [similarName, setSimilarName] = useState<string | null>(null);
  let duplicateConfirmed = useRef(false);
  let formRef = useRef<HTMLFormElement>(null);
  let nameRef = useRef<HTMLInputElement>(null);

  // Runs before the form action; cancelling here skips the action and with it
  // React's post-action reset, so nothing typed or picked is lost.
  function checkDuplicate(event: React.FormEvent<HTMLFormElement>) {
    let similar = !duplicateConfirmed.current && findSimilarExercise(name, exercises);
    duplicateConfirmed.current = false;
    if (!similar) return;
    event.preventDefault();
    setSimilarName(similar.name);
  }

  function confirmDuplicate() {
    duplicateConfirmed.current = true;
    setSimilarName(null);
    formRef.current?.requestSubmit();
  }

  function cancelDuplicate() {
    setSimilarName(null);
    nameRef.current?.focus();
  }

  async function create(formData: FormData) {
    setError(null);
    let fields = exerciseFields(formData);
    if (!fields) return setError("Name is required");
    let exerciseId = crypto.randomUUID();
    let change = await enqueue(
      { kind: "createExercise", exerciseId, ...fields },
      `Created exercise ${fields.name}`,
    );
    if (change.status === "saved") router.push(`/exercises/${exerciseId}/edit`);
    else setError(failureMessage(change));
  }

  return (
    <form ref={formRef} action={create} onSubmit={checkDuplicate} className={styles.form}>
      <label htmlFor="name" className={styles.label}>
        Name
      </label>
      <input
        id="name"
        name="name"
        ref={nameRef}
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setSimilarName(null);
        }}
        required
        autoFocus
        className={styles.input}
      />

      <label className={styles.label}>Muscle groups</label>
      <MuscleGroupPicker name="muscleGroup" secondaryName="secondaryMuscleGroup" />

      <label htmlFor="parentExerciseId" className={styles.label}>
        Parent exercise
      </label>
      <ParentExercisePicker name="parentExerciseId" exercises={exercises} exerciseName={name} />

{/*      <label htmlFor="description" className={styles.label}>
        Description
      </label>
      <textarea id="description" name="description" rows={3} className={styles.textarea} />

      <label htmlFor="videoUrl" className={styles.label}>
        Video demo URL
      </label>
      <input id="videoUrl" name="videoUrl" type="url" className={styles.input} />
*/}
      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
      {similarName ? (
        <ConfirmPanel confirmLabel="Create anyway" onConfirm={confirmDuplicate} onCancel={cancelDuplicate}>
          &ldquo;{similarName}&rdquo; already exists. Create &ldquo;{name.trim()}&rdquo; as a separate exercise anyway?
        </ConfirmPanel>
      ) : (
        <SubmitButton className={buttonStyles.primary} gerund="Creating">
          Create
        </SubmitButton>
      )}
    </form>
  );
}
