@AGENTS.md

# Reps

Phone-first workout logger, used mid-set on a weak gym signal, so speed and big tap targets matter. Brief: `reps.md`.

## Working here

- Decide ambiguous UI requests yourself (match the surrounding UI), then say in one line what you chose.
- Verify with `npx tsc --noEmit -p .` and `npx eslint <files>`. There are no tests. You can't sign in to the app (it uses an emailed magic link), so say when something wasn't checked in a browser.
- Commit only when asked: a summary line, then `-` bullets.

## Gotchas

- **Database commands must run outside the sandbox.** The sandbox blocks DNS for the Supabase host. `drizzle-kit` then exits 1 with no error message.
- **Always run the full `npm run db:push`, never a bare `drizzle-kit push`.** Drizzle strips RLS policy expressions, and the script reapplies `db/grants.sql` and `db/policies.sql`.
- **A new RLS policy or check constraint goes in both places.** Write its real SQL in `db/policies.sql`, and declare it by name in `db/schema.ts` (`pgPolicy`, or `check(name, sql\`true\`)`). Without the declaration, every push drops it and the live app fails ("violates row-level security policy") until `db/policies.sql` re-adds it. Drizzle never updates a check it already knows by name, so its real expression lives only in the SQL file.
- **Preview a push without running it** with `npx drizzle-kit push --strict --verbose < /dev/null`: it prints the SQL, then fails at the approval prompt. A healthy schema shows only the two harmless `muscle_groups` default statements.
- In `db/policies.sql`, write Unicode escapes as `\x200D` (Postgres hex), since `\u…` escapes can be turned into raw characters when written.
- **`DIRECT_URL` is the live database** (the prototype has no migrations; edit `db/schema.ts` directly). Check before anything destructive.
- **The `$space-*` scale skips 5** (1/2/3/4/6/8). An undefined SCSS variable only fails at build time.
- **Shared formatters change several screens at once.** `formatSet` and `formatSets` in `lib/sessions/format.ts` feed the home list, the run view, the design view's "Last time" line and the session summary. Mention it when a change spreads.
- **Removing a change kind can strand queued changes.** Changes persist in `localStorage`, and `operations.ts` has no default case, so a stale kind is silently marked saved.
- **Dates and times render only on the client** (`isClient ? format(…) : null` via `useIsClient`); otherwise the server and browser timezones cause hydration mismatches.

## Writes: the changelist

Never use server actions. Every edit is optimistic, through `lib/changes/` (rationale: `plans/optimistic-changes.md`):

1. Add a payload kind in `types.ts`.
2. Do the Supabase write in `operations.ts`, as an idempotent upsert keyed by a client `crypto.randomUUID()`.
3. Declare its refs in `dependencies.ts`.
4. Fold it into the data in `apply.ts`.
5. Call `enqueue(payload, "Human label")`.

Reads come from server components through `lib/*/data.ts`. The exception is the homepage, which loads a light session list and fetches a row's full data in the browser on expand (and everything on export) through `lib/sessions/queries.ts`. Client `*-view.tsx` components render `applyToX(serverData, useChanges())`. State that must survive navigation goes in the URL (e.g. `/sessions/[id]?summary`).

## Non-obvious domain rules

- `sessions.created_at` is the *workout date*: null means not started yet, and it's stamped when the run view first opens.
- Sessions have no in-progress/completed status. `/sessions/[id]` is always the logging view; `?summary` shows the read-only summary.
- `current_exercise_id` is the resume pointer: null shows the session-notes step. It's deliberately not a foreign key.
- Exercises are a shared library: everyone can read them, only the creator can edit. Variants point to their parent via `parentExerciseId`.
- Admins are rows in the `admins` table, inserted by hand over `DIRECT_URL`; the app can only read it. They can merge any duplicate exercise into another via the `merge_exercises()` security-definer function in `db/policies.sql`.

## UI conventions

- Use the tokens in `styles/_variables.scss`: the font-size floor is `$font-size-xs` (1rem); use `tap-target` for workout actions and `tap-target-sm` for chrome. Colors come from `var(--muted|--border|--accent|--danger)`, which handle light and dark mode. Single-line inputs and selects use `@include text-input`. Cards use `@include card` (`surface` plus padding); fields and rows with their own padding use `@include surface` (border, radius, translucent `--surface`); anything floating over content (popovers, menus) uses the opaque `--surface-solid`. A label with controls beside it uses `summary-row` / `summary-label` / `summary-controls`, so on narrow screens the label goes full width and the controls wrap below as a group.
- Text formats: sets read `135 lb × 5` (the "reps" label appears only when there's no weight). Time ranges use a spaced en dash. Secondary info is muted text after ` · `. Short dates look like `Tue, 12/1`.
- Accessibility is required, not optional:
  - semantic HTML with real labels
  - `srOnly` for visually hidden text
  - an ARIA combobox for the exercise picker
  - focus moved deliberately after navigation (`FocusTarget` in `run-session.tsx`)
- Never lose typed data.
