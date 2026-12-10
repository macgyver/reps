"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useRef, useState } from "react";
import buttonStyles from "@/components/submit-button.module.scss";
import { ChangeStatusMarker } from "@/components/change-status";
import { SubmitButton } from "@/components/submit-button";
import { applyToSession, applyToSessions } from "@/lib/changes/apply";
import { useChanges } from "@/lib/changes/hooks";
import { enqueue } from "@/lib/changes/store";
import type { SessionWithSets } from "@/lib/sessions/data";
import { downloadSessions, type ExportFormat } from "@/lib/sessions/export";
import { formatSet, formatTime, formatWeekdayMonthDay } from "@/lib/sessions/format";
import { selectSessionsWithSets } from "@/lib/sessions/queries";
import { createClient } from "@/lib/supabase/client";
import { useIsClient } from "@/lib/use-is-client";
import styles from "./page.module.scss";

// A row's full data, fetched when it's first expanded. null: not on the
// server yet (created offline), so the list row is all there is.
type Details = SessionWithSets | null | "loading" | "failed";

function SessionDetails({ session }: { session: SessionWithSets }) {
  let isClient = useIsClient();
  return (
    <>
      {isClient && session.createdAt ? (
        <p className={styles.sessionTimes}>
          <time dateTime={session.createdAt}>{formatTime(session.createdAt)}</time>
          {session.completedAt ? (
            <>
              {" – "}
              <time dateTime={session.completedAt}>{formatTime(session.completedAt, session.createdAt)}</time>
            </>
          ) : null}
        </p>
      ) : null}
      {session.notes ? <p className={styles.sessionNotes}>{session.notes}</p> : null}
      {session.exercises.length === 0 ? (
        <p className={styles.detailsMuted}>No exercises yet.</p>
      ) : (
        <ol className={styles.exerciseDetailList}>
          {session.exercises.map((exercise) => (
            <li key={exercise.id}>
              <span className={styles.exerciseDetailName}>{exercise.exerciseName}:</span>{" "}
              {exercise.settings ? <span className={styles.detailsMuted}>{exercise.settings} · </span> : null}
              {exercise.sets.length === 0
                ? "No sets logged"
                : exercise.sets.map((set, index) => (
                    <Fragment key={set.id}>
                      {index > 0 ? ", " : null}
                      <span className={styles.set}>{formatSet(set)}</span>
                      {set.notes ? ` (${set.notes})` : null}
                    </Fragment>
                  ))}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export function HomeView({ sessions: serverSessions }: { sessions: SessionWithSets[] }) {
  let router = useRouter();
  let isClient = useIsClient();
  let changes = useChanges();
  let sessions = applyToSessions(serverSessions, changes);
  let [failed, setFailed] = useState(false);
  let [details, setDetails] = useState<Record<string, Details>>({});
  let requested = useRef(new Set<string>());
  let [exporting, setExporting] = useState(false);
  let [exportFailed, setExportFailed] = useState(false);

  async function createSession() {
    setFailed(false);
    let sessionId = crypto.randomUUID();
    let change = await enqueue({ kind: "createSession", sessionId, createdAt: null }, "Created session");
    if (change.status === "saved") router.push(`/sessions/${sessionId}/design`);
    else setFailed(true);
  }

  // Called on hover, focus and expand, so dedupe synchronously rather than via state.
  async function loadDetails(id: string) {
    if (requested.current.has(id)) return;
    requested.current.add(id);
    setDetails((d) => ({ ...d, [id]: "loading" }));
    try {
      let [session] = await selectSessionsWithSets(createClient(), id);
      setDetails((d) => ({ ...d, [id]: session ?? null }));
    } catch {
      requested.current.delete(id);
      setDetails((d) => ({ ...d, [id]: "failed" }));
    }
  }

  async function exportSessions(format: ExportFormat) {
    if (exporting) return;
    setExporting(true);
    setExportFailed(false);
    try {
      downloadSessions(applyToSessions(await selectSessionsWithSets(createClient()), changes), format);
    } catch {
      setExportFailed(true);
    }
    setExporting(false);
  }

  function renderDetails(session: SessionWithSets) {
    let entry = details[session.id];
    if (entry === "loading" || entry === undefined) return <p className={styles.detailsMuted}>Loading…</p>;
    if (entry === "failed") {
      return (
        <p className={styles.detailsMuted}>
          Couldn&apos;t load details.{" "}
          <button type="button" className={styles.retryButton} onClick={() => loadDetails(session.id)}>
            Try again
          </button>
        </p>
      );
    }
    return <SessionDetails session={entry ? applyToSession(entry, changes) : session} />;
  }

  return (
    <main className={styles.main}>
      <form action={createSession}>
        <SubmitButton
          className={`${buttonStyles.primary} ${styles.newSessionButton}`}
          gerund="Creating session"
        >
          + New session
        </SubmitButton>
        {failed ? (
          <p role="alert" className={styles.error}>
            Couldn&apos;t create session &mdash; see <Link href="/settings">Settings</Link>.
          </p>
        ) : null}
      </form>

      <ul className={styles.sessionList}>
        {sessions.map((session) => (
          <li
            key={session.id}
            className={styles.sessionItem}
            onPointerEnter={() => loadDetails(session.id)}
            onFocus={() => loadDetails(session.id)}
          >
            <div className={styles.sessionRow}>
              <Link
                href={session.createdAt ? `/sessions/${session.id}` : `/sessions/${session.id}/design`}
                className={styles.sessionLink}
              >
                <span className={styles.sessionLabel}>
                  {session.createdAt ? (isClient ? formatWeekdayMonthDay(session.createdAt) : null) : "New session"}
                </span>
                <span className={styles.status}>
                  {session.completedAt ? "Completed" : session.createdAt ? "In progress" : "Not started"}
                </span>
              </Link>
              <ChangeStatusMarker entityId={session.id} />
              {/* The toggle only — no revealed content inside it, so this
                  element's own size never changes and the row above never
                  shifts. What it reveals lives below as a plain sibling,
                  shown via :has() rather than native details nesting, so it
                  isn't confined to this narrow icon column. */}
              <details
                className={styles.disclosure}
                onToggle={(e) => e.currentTarget.open && loadDetails(session.id)}
              >
                <summary
                  className={styles.disclosureToggle}
                  aria-label="Show workout details"
                  aria-controls={`session-details-${session.id}`}
                >
                  <svg
                    className={styles.disclosureIcon}
                    viewBox="0 0 16 16"
                    width="16"
                    height="16"
                    aria-hidden="true"
                  >
                    <path
                      d="M5 3 L11 8 L5 13"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </summary>
              </details>
            </div>
            <div id={`session-details-${session.id}`} className={styles.details} aria-live="polite">
              {renderDetails(session)}
            </div>
          </li>
        ))}
        {sessions.length === 0 ? <li className={styles.empty}>No sessions yet.</li> : null}
      </ul>

      {sessions.length > 0 ? (
        <div role="group" aria-labelledby="export-label" aria-busy={exporting} className={styles.export}>
          <span id="export-label" className={styles.detailsMuted}>
            Export all sessions:
          </span>
          {(["csv", "json"] as const).map((format) => (
            <button
              key={format}
              type="button"
              className={buttonStyles.secondary}
              aria-disabled={exporting}
              onClick={() => exportSessions(format)}
            >
              {format.toUpperCase()}
            </button>
          ))}
          {exportFailed ? (
            <p role="alert" className={styles.error}>
              Couldn&apos;t export. Check your connection and try again.
            </p>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
