"use client";

import { use, useActionState, useEffect, useState, useSyncExternalStore } from "react";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/client";
import { signInWithMagicLink, type LoginState } from "./actions";
import styles from "./page.module.scss";

function subscribeToHash(onChange: () => void) {
  addEventListener("hashchange", onChange);
  return () => removeEventListener("hashchange", onChange);
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; code?: string }> }) {
  let { error: linkError, code } = use(searchParams);
  // Older PKCE links land here with ?code; the callback exchanges it or explains why it can't.
  if (code) redirect(`/auth/callback?code=${encodeURIComponent(code)}`);
  let [state, formAction] = useActionState<LoginState, FormData>(signInWithMagicLink, null);
  // The magic link lands here with the session (or an error) in the #fragment.
  let hash = new URLSearchParams(useSyncExternalStore(subscribeToHash, () => location.hash, () => "").slice(1));
  let accessToken = hash.get("access_token");
  let refreshToken = hash.get("refresh_token");
  let [hashError, setHashError] = useState<string | null>(null);
  let signingIn = !!accessToken && !!refreshToken && !hashError;

  useEffect(() => {
    if (!accessToken || !refreshToken) return;
    createClient()
      .auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error }) => {
        if (!error) return location.replace("/");
        history.replaceState(null, "", location.pathname);
        setHashError(error.message);
      });
  }, [accessToken, refreshToken]);

  if (signingIn) {
    return (
      <main className={styles.main}>
        <h1 className={styles.brand}>Reps</h1>
        <p role="status" className={styles.message}>Signing you in…</p>
      </main>
    );
  }

  if (state && "sent" in state) {
    return (
      <main className={styles.main}>
        <h1 className={styles.brand}>Reps</h1>
        <p className={styles.message}>Check your email for a sign-in link. It works in any browser on any device.</p>
      </main>
    );
  }

  let error = state && "error" in state ? state.error : (hashError ?? hash.get("error_description") ?? linkError);
  return (
    <main className={styles.main}>
      <h1 className={styles.brand}>Reps</h1>
      <form action={formAction} className={styles.form}>
        <label htmlFor="email" className={styles.label}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoFocus
          required
          className={styles.input}
        />
        {error ? (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        ) : null}
        <SubmitButton className={styles.submit} gerund="Sending">
          Send magic link
        </SubmitButton>
      </form>
    </main>
  );
}
