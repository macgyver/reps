import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Links from emails sent before the switch to the implicit flow (see
// app/login/actions.ts): PKCE, so they only work in the browser that
// requested them. Safe to delete once those have expired.
export async function GET(request: Request) {
  let { searchParams, origin } = new URL(request.url);
  let code = searchParams.get("code");

  let message = searchParams.get("error_description") ?? "That sign-in link didn't work.";
  if (code) {
    let supabase = await createClient();
    let { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/`);
    message = `${error.message}. Request a new link; new links work in any browser.`;
  }

  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`);
}
