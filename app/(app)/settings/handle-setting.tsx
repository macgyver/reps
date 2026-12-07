"use client";

import { useState } from "react";
import buttonStyles from "@/components/submit-button.module.scss";
import { SubmitButton } from "@/components/submit-button";
import { applyToHandle } from "@/lib/changes/apply";
import { useChanges } from "@/lib/changes/hooks";
import { HANDLE_TAKEN } from "@/lib/changes/operations";
import { discard, enqueue } from "@/lib/changes/store";
import { optionalText } from "@/lib/form";
import { HANDLE_RULES, handleProblem, normalizeHandle } from "@/lib/handle";
import styles from "./page.module.scss";

export function HandleSetting({ handle: serverHandle }: { handle: string | null }) {
  let handle = applyToHandle(serverHandle, useChanges());
  let [result, setResult] = useState<{ error: string } | { saved: true } | null>(null);

  async function save(formData: FormData) {
    setResult(null);
    let text = optionalText(formData, "handle");
    let value = text && normalizeHandle(text);
    if (value === handle) return setResult({ saved: true });
    let problem = value && handleProblem(value);
    if (problem) return setResult({ error: problem });
    let change = await enqueue({ kind: "updateHandle", handle: value }, value ? `Set handle to ${value}` : "Cleared handle");
    if (change.status === "saved") return setResult({ saved: true });
    // These won't succeed on retry, so don't leave them in the changelist.
    let permanent = change.error === HANDLE_TAKEN || change.error === HANDLE_RULES;
    if (permanent) discard(change.id);
    setResult({ error: permanent ? change.error! : `Not saved (${change.error}). See Changes below to retry.` });
  }

  return (
    <form action={save} className={styles.handleForm}>
      <label htmlFor="handle" className={styles.heading}>
        Handle
      </label>
      <input
        id="handle"
        name="handle"
        defaultValue={handle ?? ""}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        aria-invalid={result && "error" in result ? true : undefined}
        aria-describedby={result && "error" in result ? "handle-hint handle-error" : "handle-hint"}
        className={styles.input}
      />
      <p id="handle-hint" className={styles.hint}>
        {HANDLE_RULES} Capitals count, so Jz and jz are different handles.
      </p>
      {result && "error" in result ? (
        <p id="handle-error" role="alert" className={styles.problem}>
          {result.error}
        </p>
      ) : null}
      <SubmitButton
        className={buttonStyles.primary}
        gerund="Saving"
        pastParticiple="Saved"
        succeeded={!!(result && "saved" in result)}
      >
        Save handle
      </SubmitButton>
    </form>
  );
}
