"use client";

import { useId, useRef, useState, type RefObject } from "react";
import { ConfirmPanel } from "@/components/confirm-panel";
import { KeyHint } from "@/components/key-hint";
import { enqueue } from "@/lib/changes/store";
import type { Exercise } from "@/lib/exercises/data";
import { findSimilarExercise } from "@/lib/exercises/similar";
import { formatMonthDay } from "@/lib/sessions/format";
import { useIsClient } from "@/lib/use-is-client";
import styles from "./exercise-picker.module.scss";

export function ExercisePicker({
  label,
  exercises,
  onPick,
  onEscape,
  searchRef,
  describedBy,
  autoFocus,
  lastUsed,
}: {
  label: string;
  exercises: Exercise[];
  lastUsed?: Record<string, string>;
  onPick: (exerciseId: string, exerciseName: string) => void;
  onEscape?: () => void;
  searchRef?: RefObject<HTMLInputElement | null>;
  describedBy?: string;
  autoFocus?: boolean;
}) {
  let [query, setQuery] = useState("");
  let [activeIndex, setActiveIndex] = useState(-1);
  let [inputFocused, setInputFocused] = useState(false);
  let [confirmingDuplicate, setConfirmingDuplicate] = useState(false);
  let [dismissed, setDismissed] = useState(false);
  let ownRef = useRef<HTMLInputElement>(null);
  let inputRef = searchRef ?? ownRef;
  let listboxId = useId();
  let isClient = useIsClient();

  let trimmedQuery = query.trim();
  let similar = trimmedQuery.length >= 3 ? findSimilarExercise(trimmedQuery, exercises) : undefined;
  let filtered = exercises.filter(
    (exercise) => exercise === similar || exercise.name.toLowerCase().includes(query.toLowerCase()),
  );

  function pick(exerciseId: string, exerciseName: string) {
    setQuery("");
    setActiveIndex(-1);
    setConfirmingDuplicate(false);
    onPick(exerciseId, exerciseName);
  }

  function cancelDuplicate() {
    setConfirmingDuplicate(false);
    inputRef.current?.focus();
  }

  function createAndPick() {
    let exerciseId = crypto.randomUUID();
    enqueue(
      {
        kind: "createExercise",
        exerciseId,
        name: trimmedQuery,
        description: null,
        videoUrl: null,
        muscleGroups: [],
        secondaryMuscleGroups: [],
        parentExerciseId: null,
      },
      `Created exercise ${trimmedQuery}`,
    );
    pick(exerciseId, trimmedQuery);
  }

  let options = [
    ...(trimmedQuery.length >= 3
      ? [{ key: "create", label: `+ Create “${trimmedQuery}”`, exercise: null }]
      : []),
    ...filtered.map((exercise) => ({ key: exercise.id, label: exercise.name, exercise })),
  ];
  // The list pops over the page while the input has focus, until Escape.
  let open = inputFocused && !dismissed;
  let active = open ? options[activeIndex] : undefined;
  let optionId = (key: string) => `${listboxId}-${key}`;
  let enterTarget = active ?? (inputFocused && options[0]?.key === "create" ? options[0] : null);

  function select(option: (typeof options)[number]) {
    if (option.exercise) pick(option.exercise.id, option.exercise.name);
    else if (similar) setConfirmingDuplicate(true);
    else createAndPick();
  }

  function moveActive(index: number) {
    setActiveIndex(index);
    if (options[index]) document.getElementById(optionId(options[index].key))?.scrollIntoView({ block: "nearest" });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) {
      e.preventDefault();
      setDismissed(false);
    } else if (e.key === "ArrowDown" && options.length > 0) {
      e.preventDefault();
      moveActive(active ? (activeIndex + 1) % options.length : 0);
    } else if (e.key === "ArrowUp" && options.length > 0) {
      e.preventDefault();
      moveActive(active ? (activeIndex - 1 + options.length) % options.length : options.length - 1);
    } else if (e.key === "Enter" && active) {
      e.preventDefault();
      select(active);
    } else if (e.key === "Enter" && options[0]?.key === "create") {
      e.preventDefault();
      setDismissed(false);
      moveActive(0);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (active) setActiveIndex(-1);
      else if (open) setDismissed(true);
      else if (query) setQuery("");
      else onEscape?.();
    }
  }

  return (
    <div className={styles.picker}>
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label={label}
        aria-describedby={describedBy}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={active ? optionId(active.key) : undefined}
        placeholder={label}
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIndex(-1);
          setConfirmingDuplicate(false);
          setDismissed(false);
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => {
          setInputFocused(true);
          setDismissed(false);
        }}
        onBlur={() => {
          setInputFocused(false);
          setActiveIndex(-1);
        }}
        className={styles.search}
      />
      {confirmingDuplicate && similar ? (
        <ConfirmPanel confirmLabel="Create anyway" onConfirm={createAndPick} onCancel={cancelDuplicate} className={styles.duplicate}>
          &ldquo;{similar.name}&rdquo; already exists. Create &ldquo;{trimmedQuery}&rdquo; as a separate exercise anyway?
        </ConfirmPanel>
      ) : null}
      <ul id={listboxId} role="listbox" aria-label="Exercises" hidden={!open} className={styles.results}>
        {options.length === 0 ? <li className={styles.empty}>No matches.</li> : null}
        {options.map((option, index) => (
          <li
            key={option.key}
            id={optionId(option.key)}
            role="option"
            aria-selected={option === active}
            className={`${styles.option} ${option === active ? styles.optionActive : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => select(option)}
            onMouseMove={() => index !== activeIndex && setActiveIndex(index)}
          >
            {option.label}
            {isClient && option.exercise && lastUsed?.[option.exercise.id] ? (
              <span className={styles.lastUsed}>
                <span className={styles.srOnly}>, last used </span>
                {formatMonthDay(lastUsed[option.exercise.id])}
              </span>
            ) : null}
            {option === enterTarget ? <KeyHint className={styles.enterIcon} /> : null}
          </li>
        ))}
      </ul>
      <p role="status" className={styles.srOnly}>
        {trimmedQuery ? `${filtered.length} ${filtered.length === 1 ? "match" : "matches"}` : ""}
      </p>
    </div>
  );
}
