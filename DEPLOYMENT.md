# Kinsmusic deployment checklist

Do not commit credentials. All Worker secrets belong in Cloudflare secret settings. Frontend build variables are public.

## Dependency order
1. Supabase: create a project, apply supabase/shared-bootstrap.sql once on the shared kinsppl project after checking schema availability (bundles migrations 0001 through 0014; do not also apply individual migrations), configure Google Auth, enable Realtime, configure advertising storage. Confirm access policies. Add kinsmusic to existing Data API exposed schemas, retaining public and other existing schemas. Never expose kinsmusic_private.
2. Google Cloud: create a dedicated project, enable YouTube Data API v3, restrict API key to that API, create OAuth web credentials and configure Supabase callback. Set approved redirect URLs for guest and playback pages. Test with authorized test users.
3. Cloudflare: deploy backend/src/index.mjs using backend/wrangler.toml. Set allowed frontend origin and Worker variables. Set secrets securely.
4. Turnstile: configure frontend hostname, place public site key in frontend build and secret in Worker.
5. Telegram: create bot, identify authorized private-chat user ID, configure webhook at /api/telegram/webhook with secret token.
6. Stripe: use test-mode credentials first, configure webhook /api/stripe/webhook for checkout.session.completed and checkout.session.async_payment_succeeded. Verify payment and publication before switching to live.
7. Frontend: build source with the public variables below. Current Next config uses /music base path; deployment must serve that path. Confirm Cloudflare Pages routing before switching from existing GitHub Pages.
8. Sign in as host and authorize that specific auth.users ID in kinsmusic_private.hosts through trusted database setup. Open a session via Telegram. Test on iPhone with a visible YouTube player.
9. Test two guest phones, simultaneous submissions, blocked autoplay, reconnect, admin skip, sign-in/out, donation test checkout, banner upload/approval/payment/publication and expiration.
10. Request increased YouTube quota through Google's official process; do not raise the local budget until approved.

## Worker secrets
SUPABASE_SERVICE_ROLE_KEY, YOUTUBE_API_KEY, TURNSTILE_SECRET, GUEST_HASH_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.

## Worker configuration
SUPABASE_URL, SUPABASE_ANON_KEY, ALLOWED_ORIGINS, TURNSTILE_HOSTNAME, TELEGRAM_ADMIN_ID, PUBLIC_SITE_URL, YOUTUBE_DAILY_UNITS (default 10000), YOUTUBE_SEARCH_LIMIT, YOUTUBE_VIDEO_LIMIT.

## Public frontend build variables
NEXT_PUBLIC_MUSIC_API_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_TURNSTILE_SITE_KEY, NEXT_PUBLIC_MUSIC_SESSION.

## Known limitations before launch
- Live provider calls, OAuth expiration/refresh, mobile autoplay and background behavior require testing.
- Advertising currently requires manual forwarding of the checkout link by the Telegram administrator.
- Notes, request history, guest priority and analytics are implemented but require live testing.
- Verify that public performance rights, YouTube terms and venue permit conditions allow the intended use.
- Free-tier capacity and payment processing fees must be assessed before production.
- Do not represent passing unit tests as full end-to-end verification.
