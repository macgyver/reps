"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ConfirmPanel } from "@/components/confirm-panel";
import { useRefreshAfterSaved } from "@/lib/changes/hooks";
import { enqueue } from "@/lib/changes/store";
import type { ChangePayload } from "@/lib/changes/types";
import type { ExerciseUsage } from "@/lib/exercises/data";
import { formatSessionDate } from "@/lib/sessions/format";
import { useIsClient } from "@/lib/use-is-client";
import styles from "./exercise-usage.module.scss";

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

const USAGE_KINDS: ChangePayload["kind"][] = [
  "addSessionExercise",
  "changeSessionExercise",
  "removeSessionExercise",
  "logSet",
  "mergeExercises",
];

export function RecentSessions({ usage, renderId }: { usage: ExerciseUsage; renderId: string }) {
  let isClient = useIsClient();
  useRefreshAfterSaved(renderId, USAGE_KINDS);
  return (
    <section className={styles.section} aria-labelledby="recent-sessions">
      <h2 id="recent-sessions" className={styles.heading}>Recent sessions</h2>
      {usage.recent.length === 0 ? (
        <p className={styles.muted}>Not used in any sessions yet.</p>
      ) : (
        <>
          <ul className={styles.sessionList}>
            {usage.recent.map((use) => (
              <li key={use.sessionId}>
                <Link href={`/sessions/${use.sessionId}`} className={styles.sessionLink}>
                  <span>{use.createdAt ? (isClient ? formatSessionDate(use.createdAt) : null) : "Not started"}</span>
                  <span className={styles.muted}>{plural(use.setCount, "set")}</span>
                </Link>
              </li>
            ))}
          </ul>
          {usage.sessionCount > usage.recent.length ? (
            <p className={styles.muted}>Used in {plural(usage.sessionCount, "session")} in total.</p>
          ) : null}
        </>
      )}
    </section>
  );
}

export function DeleteExercise({ exerciseId, name, sessionCount }: { exerciseId: string; name: string; sessionCount: number }) {
  let router = useRouter();
  let [confirming, setConfirming] = useState(false);
  let returnFocus = useRef(false);

  function cancel() {
    returnFocus.current = true;
    setConfirming(false);
  }

  function confirm() {
    enqueue({ kind: "deleteExercise", exerciseId }, `Deleted exercise ${name}`);
    router.push("/exercises");
  }

  return (
    <section className={styles.section}>
      {confirming ? (
        <ConfirmPanel confirmLabel="Delete exercise" onConfirm={confirm} onCancel={cancel}>
          Delete {name}?{" "}
          {sessionCount
            ? sessionCount === 1
              ? "It's in one of your sessions. Deleting it also removes it, and the sets logged for it, from that session. "
              : `It's in ${sessionCount} of your sessions. Deleting it also removes it, and the sets logged for it, from those sessions. `
            : null}
          This can&apos;t be undone.
        </ConfirmPanel>
      ) : (
        <button
          type="button"
          ref={(button) => {
            if (button && returnFocus.current) {
              returnFocus.current = false;
              button.focus();
            }
          }}
          className={styles.deleteButton}
          onClick={() => setConfirming(true)}
        >
          Delete exercise
        </button>
      )}
    </section>
  );
}
