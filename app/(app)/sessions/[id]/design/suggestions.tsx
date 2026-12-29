"use client";

import { useId, useRef, useState } from "react";
import buttonStyles from "@/components/submit-button.module.scss";
import { MUSCLE_GROUPS } from "@/components/muscle-group-picker";
import type { Exercise } from "@/lib/exercises/data";
import { fetchUses, suggestExercises, type Suggestion, type Use } from "@/lib/exercises/suggest";
import { formatMonthDay } from "@/lib/sessions/format";
import { createClient } from "@/lib/supabase/client";
import styles from "./page.module.scss";

export function Suggestions({
  sessionId,
  exercises,
  inSession,
  onAdd,
}: {
  sessionId: string;
  exercises: Exercise[];
  inSession: Set<string>;
  onAdd: (exerciseId: string, exerciseName: string) => void;
}) {
  let [state, setState] = useState<Suggestion[] | "loading" | "failed" | null>(null);
  let [group, setGroup] = useState("");
  let uses = useRef<Use[] | null>(null);
  let headingId = useId();
  let groupId = useId();

  async function suggest(muscleGroup: string, refetch: boolean) {
    setState("loading");
    try {
      if (refetch || !uses.current) uses.current = await fetchUses(createClient(), sessionId);
      let candidates = muscleGroup
        ? exercises.filter((e) => e.muscleGroups.includes(muscleGroup) || e.secondaryMuscleGroups.includes(muscleGroup))
        : exercises;
      setState(suggestExercises(candidates, inSession, uses.current, formatMonthDay));
    } catch {
      setState("failed");
    }
  }

  function changeGroup(muscleGroup: string) {
    setGroup(muscleGroup);
    if (Array.isArray(state)) suggest(muscleGroup, false);
  }

  let groupLabel = MUSCLE_GROUPS.find((g) => g.key === group)?.label;

  return (
    <section className={styles.suggestions} aria-labelledby={headingId} aria-busy={state === "loading"}>
      <h2 id={headingId} className={styles.srOnly}>
        Suggestions
      </h2>
      <div className={styles.suggestControls}>
        <button
          type="button"
          className={buttonStyles.secondary}
          aria-disabled={state === "loading"}
          onClick={() => state !== "loading" && suggest(group, true)}
        >
          {Array.isArray(state) ? "Suggest again" : "Suggest exercises"}
        </button>
        <label htmlFor={groupId} className={styles.srOnly}>
          Muscle group
        </label>
        <select id={groupId} value={group} onChange={(e) => changeGroup(e.target.value)} className={styles.groupSelect}>
          <option value="">All muscle groups</option>
          {MUSCLE_GROUPS.map((g) => (
            <option key={g.key} value={g.key}>
              {g.label}
            </option>
          ))}
        </select>
      </div>
      <div aria-live="polite">
        {state === "loading" ? <p className={styles.empty}>Finding suggestions…</p> : null}
        {state === "failed" ? <p className={styles.empty}>Couldn&apos;t load your history. Check your connection and try again.</p> : null}
        {Array.isArray(state) && state.length === 0 ? (
          <p className={styles.empty}>No suggestions{groupLabel ? ` for ${groupLabel}` : ""} right now.</p>
        ) : null}
        {Array.isArray(state) && state.length > 0 ? (
          <ul className={styles.exerciseList}>
            {state.map(({ exercise, reason }) => {
              let added = inSession.has(exercise.id);
              return (
                <li key={exercise.id} className={styles.exerciseRow}>
                  <div className={styles.exerciseInfo}>
                    <span>{exercise.name}</span>
                    <p className={styles.lastTime}>{reason}</p>
                  </div>
                  <div className={styles.rowControls}>
                    <button
                      type="button"
                      className={styles.rowButton}
                      aria-label={added ? `${exercise.name} added` : `Add ${exercise.name}`}
                      aria-disabled={added}
                      onClick={() => !added && onAdd(exercise.id, exercise.name)}
                    >
                      {added ? "Added" : "Add"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
