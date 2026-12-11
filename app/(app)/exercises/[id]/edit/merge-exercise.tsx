"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import buttonStyles from "@/components/submit-button.module.scss";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { applyToExercises } from "@/lib/changes/apply";
import { useChanges } from "@/lib/changes/hooks";
import { enqueue } from "@/lib/changes/store";
import type { Exercise } from "@/lib/exercises/data";
import { findSimilarExercise } from "@/lib/exercises/similar";
import formStyles from "../../form.module.scss";
import styles from "./exercise-usage.module.scss";

export function MergeExercise({ exercise, otherExercises }: { exercise: Exercise; otherExercises: Exercise[] }) {
  let router = useRouter();
  let others = applyToExercises(otherExercises, useChanges());
  let [targetId, setTargetId] = useState(() => findSimilarExercise(exercise.name, others)?.id ?? "");
  let [confirming, setConfirming] = useState(false);
  let selectId = useId();
  let target = others.find((e) => e.id === targetId);

  function confirm() {
    if (!target) return;
    enqueue(
      { kind: "mergeExercises", sourceId: exercise.id, targetId: target.id, targetName: target.name },
      `Merged ${exercise.name} into ${target.name}`,
    );
    router.push(`/exercises/${target.id}/edit`);
  }

  return (
    <section className={styles.section} aria-labelledby={`${selectId}-heading`}>
      <h2 id={`${selectId}-heading`} className={styles.heading}>Merge duplicate</h2>
      <ConfirmDialog open={confirming && !!target} confirmLabel="Merge" onConfirm={confirm} onCancel={() => setConfirming(false)}>
        Merge {exercise.name} into {target?.name}? Every session that uses {exercise.name} will use {target?.name}{" "}
        instead, its variants will point to {target?.name}, and {exercise.name} will be deleted. This can&apos;t be
        undone.
      </ConfirmDialog>
      <label htmlFor={selectId} className={formStyles.label}>
        Merge {exercise.name} into
      </label>
      <select
        id={selectId}
        value={targetId}
        onChange={(e) => setTargetId(e.target.value)}
        className={formStyles.input}
      >
        <option value="">Choose an exercise…</option>
        {others.map((e) => (
          <option key={e.id} value={e.id}>
            {e.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={`${buttonStyles.secondary} ${styles.mergeButton}`}
        disabled={!target}
        onClick={() => setConfirming(true)}
      >
        Merge…
      </button>
    </section>
  );
}
