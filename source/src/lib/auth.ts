/**
 * Sign-in gate, shared by the proxy (src/proxy.ts), the sign-in page and the
 * server actions. No server-only imports here: the proxy imports this file.
 *
 * Today the session is a preview cookie. When Google OAuth / email sign-in is
 * added (e.g. Supabase Auth or Auth.js), keep these names and swap
 * `isSignedIn()` for a real session check.
 */

/** httpOnly session cookie (the real auth provider's cookie replaces it). */
export const SESSION_COOKIE = "kp_session";

/** Readable flag so client UI can show "Sign in" vs the avatar. Not a security boundary. */
export const SIGNED_IN_FLAG = "kp_signed_in";

/** Browsing Home is open; these need an account. */
export const PROTECTED_PREFIXES = [
  "/dashboard/kinspeople", // any profile, and booking from it
  "/dashboard/activities", // an activity's details
  "/dashboard/saved",
  "/dashboard/messages",
  "/dashboard/bookings",
  "/dashboard/profile",
  "/dashboard/host", // host onboarding and activities
  "/dashboard/admin", // activity review queue (admins only in production)
] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isSignedIn(cookieValue: string | undefined): boolean {
  return Boolean(cookieValue);
}

/** Only same-site paths are allowed as a post-sign-in destination. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/dashboard";
  return next;
}
