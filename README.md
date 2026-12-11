# Reps

A phone-first workout logger. Plan a session from your exercise library, then log each set in a couple of taps. Edits save instantly and queue up on a weak signal. Failed saves wait in Settings → Changes for a retry.

Next.js, Supabase (Postgres, magic-link auth, RLS), SCSS modules, Vercel.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in.
3. `npm run db:push` syncs `db/schema.ts`, the grants and the RLS policies.
4. `npm run dev`
5. In Supabase → Authentication → URL Configuration, set the Site URL and allow `<site>/**` under Redirect URLs (e.g. `http://localhost:3000/**`). Magic links use the implicit flow, so they work in any browser with Supabase's default email template (see `app/login/actions.ts`).

Working with Claude Code? See `CLAUDE.md`.

## Todo

- indicate which muscle group each exercise is for, primarily and secondarily maybe? make this property searchable when adding an exercise to a session
- suggest exercises to use when designing a session, based on which muscle groups are not worked yet and which exercises have not been used recently

## Random thoughts

- modifications currently are added at the exercise level, but maybe they should be on the session_exercise? or both? or neither?
