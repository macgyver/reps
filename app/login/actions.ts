"use server";

import { createClient } from "@supabase/supabase-js";

export type LoginState = { error: string } | { sent: true } | null;

export async function signInWithMagicLink(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  let email = formData.get("email");
  if (typeof email !== "string" || !email) {
    return { error: "Enter a valid email address" };
  }

  // Implicit flow: the link carries the session tokens in its #fragment, which
  // the login page reads, so it works in any browser. PKCE would need a
  // verifier cookie from the browser that asked, which breaks when the link
  // opens elsewhere (email app, another browser, the home-screen app).
  // A plain client: @supabase/ssr's clients always force PKCE.
  let supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false } },
  );
  let siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  let { error } = await supabase.auth.signInWithOtp({
    email,
    // If Supabase's redirect allowlist rejects this it falls back to the site
    // URL, which also ends up here (the proxy redirects, keeping the #fragment).
    options: { emailRedirectTo: `${siteUrl}/login` },
  });

  if (error) {
    return { error: error.message };
  }

  return { sent: true };
}
