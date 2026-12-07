import { sql, type SQL } from "drizzle-orm";
import { AnyPgColumn, check, integer, numeric, pgEnum, pgPolicy, pgSchema, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { authenticatedRole } from "drizzle-orm/supabase";
import { WEIGHT_UNITS } from "../lib/weight-units";

// Stub for Supabase's built-in auth.users table, purely for FK typing.
// drizzle.config.ts scopes push/introspect to the public schema, so this
// is never itself created/altered by drizzle-kit.
const authSchema = pgSchema("auth");
export const authUsers = authSchema.table("users", {
  id: uuid("id").primaryKey(),
});

// Policies and check constraints are declared here only so `drizzle-kit push`
// knows they exist; anything it doesn't know about, it drops, leaving the live
// app without RLS policies until db/policies.sql re-adds them. The real
// definitions live in db/policies.sql: push drops policy expressions when it
// creates policies, and never updates a check it already knows by name.
function ownRows(name: string, condition: SQL) {
  return pgPolicy(name, { for: "all", to: authenticatedRole, using: condition, withCheck: condition });
}
let isOwner = sql`user_id = auth.uid()`;
let isCreator = sql`created_by = auth.uid()`;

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
}, () => [
  pgPolicy("exercises_select_all", { for: "select", to: authenticatedRole, using: sql`true` }),
  pgPolicy("exercises_insert_own", { for: "insert", to: authenticatedRole, withCheck: isCreator }),
  pgPolicy("exercises_update_own", { for: "update", to: authenticatedRole, using: isCreator, withCheck: isCreator }),
  pgPolicy("exercises_delete_own", { for: "delete", to: authenticatedRole, using: isCreator }),
]).enableRLS();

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
}, () => [ownRows("sessions_all_own", isOwner)]).enableRLS();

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
}, () => [
  ownRows(
    "session_exercises_all_own",
    sql`exists (select 1 from sessions s where s.id = session_id and s.user_id = auth.uid())`,
  ),
]).enableRLS();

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
}, () => [
  ownRows(
    "sets_all_own",
    sql`exists (select 1 from session_exercises se join sessions s on s.id = se.session_id where se.id = session_exercise_id and s.user_id = auth.uid())`,
  ),
]).enableRLS();

// One row per user, created on first save; no row means the defaults.
export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  weightUnit: weightUnit("weight_unit").notNull().default("lbs"),
  // Format rules: lib/handle.ts, with a DB backstop in db/policies.sql.
  handle: text("handle").unique(),
}, () => [
  ownRows("user_settings_all_own", isOwner),
  check("user_settings_handle_format", sql`true`),
]).enableRLS();

// Users who can merge any exercises. Read-only to the app; add rows by hand
// over DIRECT_URL so nobody can grant themselves admin.
export const admins = pgTable("admins", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
}, () => [pgPolicy("admins_select_own", { for: "select", to: authenticatedRole, using: isOwner })]).enableRLS();
