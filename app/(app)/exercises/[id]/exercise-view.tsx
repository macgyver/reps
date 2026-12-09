"use client";

import Link from "next/link";
import { MUSCLE_GROUPS } from "@/components/muscle-group-picker";
import { applyToExercises } from "@/lib/changes/apply";
import { useChanges } from "@/lib/changes/hooks";
import type { Exercise } from "@/lib/exercises/data";
import styles from "./page.module.scss";

function muscleLabels(keys: string[]) {
  return MUSCLE_GROUPS.filter((group) => keys.includes(group.key))
    .map((group) => group.label)
    .join(", ");
}

export function ExerciseView({ exercise: serverExercise, canEdit }: { exercise: Exercise; canEdit: boolean }) {
  let exercise = applyToExercises([serverExercise], useChanges()).find((e) => e.id === serverExercise.id);
  if (!exercise) return <h1>Exercise deleted</h1>;

  let primary = muscleLabels(exercise.muscleGroups);
  let secondary = muscleLabels(exercise.secondaryMuscleGroups);

  return (
    <>
      <div className={styles.header}>
        <h1>{exercise.name}</h1>
        {canEdit ? (
          <Link href={`/exercises/${exercise.id}/edit`} className={styles.editLink}>
            Edit
          </Link>
        ) : null}
      </div>
      {exercise.parentExerciseId && exercise.parentExerciseName ? (
        <p className={styles.muted}>
          Variant of <Link href={`/exercises/${exercise.parentExerciseId}`}>{exercise.parentExerciseName}</Link>
        </p>
      ) : null}
      {exercise.description ? <p className={styles.description}>{exercise.description}</p> : null}
      {primary || secondary ? (
        <dl className={styles.muscles}>
          {primary ? (
            <>
              <dt>Primary</dt>
              <dd>{primary}</dd>
            </>
          ) : null}
          {secondary ? (
            <>
              <dt>Secondary</dt>
              <dd>{secondary}</dd>
            </>
          ) : null}
        </dl>
      ) : null}
      {exercise.videoUrl ? (
        <a href={exercise.videoUrl} target="_blank" rel="noreferrer" className={styles.video}>
          Watch demo
        </a>
      ) : null}
    </>
  );
}
