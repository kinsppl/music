"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SIGNED_IN_FLAG, safeNext } from "@/lib/auth";

/*
 * PREVIEW sign-in: starts a session without a real account.
 *
 * To connect real sign-in, replace the body of `signIn`:
 *  - Google: start the OAuth flow (e.g. `supabase.auth.signInWithOAuth({
 *    provider: "google", options: { redirectTo: `${SITE_URL}/auth/callback?next=…` } })`
 *    or Auth.js `signIn("google", { redirectTo })`) and set the session cookie
 *    in the callback route.
 *  - Email: send a magic link / one-time code and set the cookie when it's
 *    confirmed.
 * Keep SESSION_COOKIE (or point lib/auth.ts at the provider's cookie) so the
 * proxy keeps working.
 */

const THIRTY_DAYS = 60 * 60 * 24 * 30;

export async function signIn(formData: FormData) {
  const next = safeNext(String(formData.get("next") ?? ""));
  const method = formData.get("method") === "google" ? "google" : "email";
  const store = await cookies();
  const secure = process.env.NODE_ENV === "production";

  store.set(SESSION_COOKIE, `preview-${method}`, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: THIRTY_DAYS });
  store.set(SIGNED_IN_FLAG, "1", { httpOnly: false, sameSite: "lax", secure, path: "/", maxAge: THIRTY_DAYS });
  redirect(next);
}

export async function signOut() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(SIGNED_IN_FLAG);
  redirect("/dashboard");
}
