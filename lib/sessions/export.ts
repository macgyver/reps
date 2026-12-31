import type { SessionWithSets } from "./data";

export type ExportFormat = "json" | "csv";

const CSV_HEADER = ["Date", "Session notes", "Exercise", "Settings", "Weight", "Unit", "Reps", "Exercise notes"];

function toJson(sessions: SessionWithSets[]) {
  let data = sessions.map((session) => ({
    date: session.createdAt,
    notes: session.notes,
    exercises: session.exercises.map((exercise) => ({
      name: exercise.exerciseName,
      settings: exercise.settings,
      sets: exercise.sets.map(({ weight, weightUnit, reps }) => ({ weight, weightUnit, reps })),
      notes: exercise.notes,
    })),
  }));
  return JSON.stringify(data, null, 2);
}

function csvCell(value: string | number | null) {
  let text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// One row per set. Exercises without sets, and sessions without exercises,
// still get a row so nothing is dropped.
function toCsv(sessions: SessionWithSets[]) {
  let rows: (string | number | null)[][] = [CSV_HEADER];
  for (let session of sessions) {
    let sessionCells = [session.createdAt, session.notes];
    if (session.exercises.length === 0) rows.push([...sessionCells]);
    for (let exercise of session.exercises) {
      let exerciseCells = [...sessionCells, exercise.exerciseName, exercise.settings];
      if (exercise.sets.length === 0) rows.push([...exerciseCells, null, null, null, exercise.notes]);
      for (let set of exercise.sets) {
        rows.push([...exerciseCells, set.weight, set.weightUnit, set.reps, exercise.notes]);
      }
    }
  }
  // The byte-order mark makes Excel read accents and emoji as UTF-8.
  return "﻿" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

// Saves every session, with exercises and sets, as one file. Built from
// what's on screen, so it includes changes that haven't synced yet.
export function downloadSessions(sessions: SessionWithSets[], format: ExportFormat) {
  let blob =
    format === "json"
      ? new Blob([toJson(sessions)], { type: "application/json" })
      : new Blob([toCsv(sessions)], { type: "text/csv" });
  let url = URL.createObjectURL(blob);
  let link = document.createElement("a");
  link.href = url;
  link.download = `reps-sessions-${new Date().toLocaleDateString("sv")}.${format}`;
  link.click();
  // Revoking in the same tick can cancel the download in Safari.
  setTimeout(() => URL.revokeObjectURL(url));
}
