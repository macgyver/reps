import { AnyPgColumn, integer, numeric, pgEnum, pgSchema, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { WEIGHT_UNITS } from "../lib/weight-units";

// Stub for Supabase's built-in auth.users table, purely for FK typing.
// drizzle.config.ts scopes push/introspect to the public schema, so this
// is never itself created/altered by drizzle-kit.
const authSchema = pgSchema("auth");
export const authUsers = authSchema.table("users", {
  id: uuid("id").primaryKey(),
});

// RLS is enabled per table below, but the actual policy conditions live in
// db/policies.sql — `drizzle-kit push` creates named policies correctly but
// silently drops their USING/WITH CHECK expressions on apply, so they're
// applied by hand instead (see db/apply-policies.cjs, run via `npm run db:push`).

export const weightUnit = pgEnum("weight_unit", WEIGHT_UNITS);

export const exercises = pgTable("exercises", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  videoUrl: text("video_url"),
  // Fixed, known set of muscle group keys (see MUSCLE_GROUPS in
  // components/muscle-group-picker.tsx) — a plain array column rather than a
  // lookup table since the set of possible values isn't user-editable data.
  // muscle_groups holds the primary groups.
  muscleGroups: text("muscle_groups").array().notNull().default([]),
  secondaryMuscleGroups: text("secondary_muscle_groups").array().notNull().default([]),
  // The more general exercise this one is a variant of (e.g. "deficit
  // curtsy squat" -> "curtsy squat"), if any.
  parentExerciseId: uuid("parent_exercise_id").references((): AnyPgColumn => exercises.id, { onDelete: "set null" }),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => authUsers.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => authUsers.id),
  // The workout's date: null until the session is first started, then
  // stamped and editable. (Named before it meant that.)
  createdAt: timestamp("created_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  // Free text (warm-up, goals…) shown before the first exercise.
  notes: text("notes"),
  // The exercise being shown while running the session, so it resumes in
  // place; null shows the notes step, and it's cleared on completion.
  // Deliberately not a foreign key: a second relationship between these
  // tables would make PostgREST embeds ambiguous, and a stale id just falls
  // back to the first exercise.
  currentSessionExerciseId: uuid("current_session_exercise_id"),
}).enableRLS();

export const sessionExercises = pgTable("session_exercises", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => sessions.id, { onDelete: "cascade" }),
  exerciseId: uuid("exercise_id")
    .notNull()
    .references(() => exercises.id),
  position: integer("position").notNull(),
  // Free-text equipment setup (seat height, pin, grip…) for the whole
  // exercise in this session, rather than per set.
  settings: text("settings"),
}).enableRLS();

export const sets = pgTable("sets", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionExerciseId: uuid("session_exercise_id")
    .notNull()
    .references(() => sessionExercises.id, { onDelete: "cascade" }),
  performedAt: timestamp("performed_at", { withTimezone: true }).defaultNow(),
  weight: numeric("weight", { mode: "number" }),
  weightUnit: weightUnit("weight_unit").notNull().default("lbs"),
  reps: integer("reps"),
  notes: text("notes"),
}).enableRLS();

// One row per user, created on first save; no row means the defaults.
export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  weightUnit: weightUnit("weight_unit").notNull().default("lbs"),
}).enableRLS();

// Users who can merge any exercises. Read-only to the app; add rows by hand
// over DIRECT_URL so nobody can grant themselves admin.
export const admins = pgTable("admins", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
}).enableRLS();
