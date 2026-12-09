"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import buttonStyles from "@/components/submit-button.module.scss";
import { ChangeStatusMarker } from "@/components/change-status";
import { SubmitButton } from "@/components/submit-button";
import { applyToSessions } from "@/lib/changes/apply";
import { useChanges } from "@/lib/changes/hooks";
import { enqueue } from "@/lib/changes/store";
import type { SessionWithSets } from "@/lib/sessions/data";
import { downloadSessions } from "@/lib/sessions/export";
import { formatSet, formatTime, formatWeekdayMonthDay } from "@/lib/sessions/format";
import { useIsClient } from "@/lib/use-is-client";
import styles from "./page.module.scss";

function summarize(session: SessionWithSets): string {
  if (session.exercises.length === 0) return "No exercises yet";
  return session.exercises.map((exercise) => exercise.exerciseName).join(", ");
}

export function HomeView({ sessions: serverSessions }: { sessions: SessionWithSets[] }) {
  let router = useRouter();
  let isClient = useIsClient();
  let sessions = applyToSessions(serverSessions, useChanges());
  let [failed, setFailed] = useState(false);

  async function createSession() {
    setFailed(false);
    let sessionId = crypto.randomUUID();
    let change = await enqueue({ kind: "createSession", sessionId, createdAt: null }, "Created session");
    if (change.status === "saved") router.push(`/sessions/${sessionId}/design`);
    else setFailed(true);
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
          <li key={session.id} className={styles.sessionItem}>
            <div className={styles.sessionRow}>
              <Link
                href={session.createdAt ? `/sessions/${session.id}` : `/sessions/${session.id}/design`}
                className={styles.sessionLink}
                title={summarize(session)}
              >
                <span className={styles.sessionLabel}>{session.createdAt ? (isClient ? formatWeekdayMonthDay(session.createdAt) : null) : summarize(session)}</span>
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
              <details className={styles.disclosure}>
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
            <div id={`session-details-${session.id}`} className={styles.details}>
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
            </div>
          </li>
        ))}
        {sessions.length === 0 ? <li className={styles.empty}>No sessions yet.</li> : null}
      </ul>

      {sessions.length > 0 ? (
        <div role="group" aria-labelledby="export-label" className={styles.export}>
          <span id="export-label" className={styles.detailsMuted}>
            Export all sessions:
          </span>
          {(["csv", "json"] as const).map((format) => (
            <button
              key={format}
              type="button"
              className={buttonStyles.secondary}
              onClick={() => downloadSessions(sessions, format)}
            >
              {format.toUpperCase()}
            </button>
          ))}
        </div>
      ) : null}
    </main>
  );
}
