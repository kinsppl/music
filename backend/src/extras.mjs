// Paid extras: a $1 move up, or 1 free a day for signed-in guests. (Voice messages are free for everyone.)
// The $1 is only HELD on the card (Stripe manual capture). It is taken when the extra happens
// (the song plays) and the hold is cancelled otherwise, so nothing is ever refunded.
const enc = new TextEncoder();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const EXTRA_PRICE_CENTS = 100;
/** Seconds the partner ad shows before a guest who is not signed in can add their song. */
export const AD_SECONDS = 4;

export class ExtraError extends Error { constructor(status, message) { super(message); this.status = status; } }

export async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text))), b => b.toString(16).padStart(2, '0')).join('');
}

/** The same phone gets the same value every time, so it can be told what happened to its extras. */
export const deviceHash = (env, guestId) => hmacHex(env.GUEST_HASH_SECRET, 'device:' + guestId);

export async function rpc(env, fetcher, name, args) {
  const r = await fetcher(new URL('/rest/v1/rpc/' + name, env.SUPABASE_URL), { method: 'POST', headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'content-type': 'application/json', 'Content-Profile': 'kinsmusic' }, body: JSON.stringify(args), signal: AbortSignal.timeout(8000) });
  const text = await r.text();
  const d = text ? JSON.parse(text) : null;
  if (!r.ok) { const e = new Error('Database operation failed'); e.code = d?.code; throw e; }
  return d;
}

export async function stripe(env, fetcher, path, params, method = 'POST') {
  const r = await fetcher('https://api.stripe.com/v1/' + path, { method, headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY }, ...(method === 'POST' ? { body: params || new URLSearchParams() } : {}), signal: AbortSignal.timeout(10000) });
  const d = await r.json();
  if (!r.ok) { const e = new Error(d?.error?.message || 'Stripe request failed'); e.stripe = d?.error; throw e; }
  return d;
}

/** Opens a Stripe page that holds $1 for an extra. */
export async function openCheckout(env, fetcher, { kind, returnUrl, metadata }) {
  const back = new URL(returnUrl);
  const param = kind === 'voice' ? 'voice_session' : 'priority_session';
  const success = back.href + (back.search ? '&' : '?') + param + '={CHECKOUT_SESSION_ID}';
  const p = new URLSearchParams({
    mode: 'payment', success_url: success, cancel_url: back.href,
    'line_items[0][price_data][currency]': 'cad',
    'line_items[0][price_data][product_data][name]': kind === 'voice' ? 'Kinsmusic voice message' : 'Kinsmusic move up',
    'line_items[0][price_data][product_data][description]': kind === 'voice' ? 'Charged only when your message plays.' : 'Charged only when your song plays.',
    'line_items[0][price_data][unit_amount]': String(EXTRA_PRICE_CENTS), 'line_items[0][quantity]': '1',
    'payment_intent_data[capture_method]': 'manual',
    'metadata[kind]': kind,
  });
  for (const [k, v] of Object.entries(metadata || {})) { p.set('metadata[' + k + ']', v); p.set('payment_intent_data[metadata][' + k + ']', v); }
  p.set('payment_intent_data[metadata][kind]', kind);
  return stripe(env, fetcher, 'checkout/sessions', p);
}

/** Checks with Stripe that the $1 is on hold for this extra, and returns the payment id. */
export async function confirmHold(env, fetcher, checkoutId, kind) {
  if (!/^cs_[A-Za-z0-9_]{8,200}$/.test(checkoutId || '')) throw new ExtraError(400, 'Payment not found');
  const s = await stripe(env, fetcher, 'checkout/sessions/' + encodeURIComponent(checkoutId) + '?expand[]=payment_intent', null, 'GET');
  const intent = s.payment_intent;
  if (s.status !== 'complete' || s.metadata?.kind !== kind || !intent || intent.status !== 'requires_capture' || intent.amount !== EXTRA_PRICE_CENTS) throw new ExtraError(402, 'Payment not completed');
  return { session: s, intentId: intent.id };
}

/** Takes or drops every hold that is due. Safe to run any number of times. */
export async function settleExtras(env, fetcher) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return 0;
  await rpc(env, fetcher, 'extras_abandon_stale', {});
  const due = await rpc(env, fetcher, 'extras_due', {});
  let settled = 0;
  for (const x of due || []) {
    try {
      if (x.method === 'free') {
        await rpc(env, fetcher, 'extras_settled', { p_id: x.id, p_status: x.action === 'capture' ? 'done' : 'canceled', p_reason: x.reason });
      } else {
        if (!env.STRIPE_SECRET_KEY || !x.payment_intent) continue;
        try {
          await stripe(env, fetcher, 'payment_intents/' + encodeURIComponent(x.payment_intent) + '/' + (x.action === 'capture' ? 'capture' : 'cancel'));
        } catch (e) {
          // Already captured or cancelled at Stripe (for example a retry, or a hold that expired): record what Stripe says.
          const pi = await stripe(env, fetcher, 'payment_intents/' + encodeURIComponent(x.payment_intent), null, 'GET');
          if (!['succeeded', 'canceled'].includes(pi.status)) throw e;
          x.action = pi.status === 'succeeded' ? 'capture' : 'cancel';
        }
        await rpc(env, fetcher, 'extras_settled', { p_id: x.id, p_status: x.action === 'capture' ? 'captured' : 'canceled', p_reason: x.reason });
      }
      settled++;
    } catch { /* left for the next run */ }
  }
  return settled;
}

/** A short signed ticket proving the ad step was shown, checked when the song is added. */
export async function adTicket(env, guestId, now = Date.now()) {
  const t = String(Math.floor(now / 1000));
  return t + '.' + (await hmacHex(env.GUEST_HASH_SECRET, 'ad:' + guestId + ':' + t)).slice(0, 32);
}
export async function checkAdTicket(env, guestId, ticket, now = Date.now()) {
  const m = /^(\d{10})\.([0-9a-f]{32})$/.exec(ticket || '');
  if (!m) return false;
  const age = now / 1000 - Number(m[1]);
  if (age < AD_SECONDS - 0.5 || age > 600) return false;
  return (await hmacHex(env.GUEST_HASH_SECRET, 'ad:' + guestId + ':' + m[1])).slice(0, 32) === m[2];
}

async function signedInUser(env, fetcher, request) {
  const auth = request.headers.get('authorization');
  if (!auth) return null;
  if (!env.SUPABASE_ANON_KEY || !/^Bearer \S+$/.test(auth)) throw new ExtraError(401, 'Sign in again');
  const r = await fetcher(new URL('/auth/v1/user', env.SUPABASE_URL), { headers: { apikey: env.SUPABASE_ANON_KEY, authorization: auth }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new ExtraError(401, 'Sign in again');
  const id = (await r.json()).id;
  if (!UUID.test(id || '')) throw new ExtraError(401, 'Sign in again');
  return id;
}
export { signedInUser };

/** Cloudflare's check that a person is asking, not a robot. Each pass works once. */
async function checkPerson(env, fetcher, pass) {
  if (!env.TURNSTILE_SECRET) throw new ExtraError(503, 'Not configured');
  if (typeof pass !== 'string' || !pass || pass.length > 2048) throw new ExtraError(403, 'Verification failed');
  const r = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: pass }), signal: AbortSignal.timeout(8000) });
  const proof = await r.json();
  if (!r.ok || !proof.success || (env.TURNSTILE_HOSTNAME && !String(env.TURNSTILE_HOSTNAME).split(',').map(h => h.trim()).includes(proof.hostname))) throw new ExtraError(403, 'Verification failed');
}

function safeReturn(env, value) {
  let u; try { u = new URL(value); } catch { throw new ExtraError(400, 'Invalid return page'); }
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (u.protocol !== 'https:' && !(u.hostname === 'localhost')) throw new ExtraError(400, 'Invalid return page');
  if (!allowed.includes(u.origin)) throw new ExtraError(400, 'Invalid return page');
  u.hash = ''; u.searchParams.delete('voice_session'); u.searchParams.delete('priority_session');
  return u.href;
}

const PATHS = new Set(['/api/priority/checkout', '/api/extras/allowance', '/api/extras/notices', '/api/extras/notices/seen', '/api/ads/ticket']);

export async function extrasRoute(request, env, fetcher, respond) {
  const path = new URL(request.url).pathname;
  if (!PATHS.has(path)) return null;
  try {
    if (request.method !== 'POST') throw new ExtraError(405, 'Method not allowed');
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.GUEST_HASH_SECRET) throw new ExtraError(503, 'Not configured');
    const raw = await request.text(); if (raw.length > 4096) throw new ExtraError(413, 'Request too large');
    let b; try { b = JSON.parse(raw); } catch { throw new ExtraError(400, 'Invalid request'); }
    if (!b || !UUID.test(b.guest_id || '')) throw new ExtraError(400, 'Guest identity required');
    const device = await deviceHash(env, b.guest_id);

    if (path === '/api/ads/ticket') return respond({ ticket: await adTicket(env, b.guest_id), seconds: AD_SECONDS });

    const user = await signedInUser(env, fetcher, request);
    if (path === '/api/extras/allowance') {
      if (!user) throw new ExtraError(401, 'Sign in required');
      return respond(await rpc(env, fetcher, 'extras_allowance', { p_user: user }));
    }
    if (path === '/api/extras/notices') return respond({ notices: await rpc(env, fetcher, 'extras_notices', { p_device: device, p_user: user }) });
    if (path === '/api/extras/notices/seen') {
      const ids = Array.isArray(b.ids) ? b.ids.filter(x => UUID.test(x)).slice(0, 20) : [];
      await rpc(env, fetcher, 'extras_seen', { p_device: device, p_user: user, p_ids: ids });
      return respond({ ok: true });
    }

    if (!env.STRIPE_SECRET_KEY) throw new ExtraError(503, 'Payments not configured');
    const returnUrl = safeReturn(env, b.return_url);
    // Move up: only for the guest's own song, and only once per song (checked again when it is applied).
    if (!UUID.test(b.priority_id || '')) throw new ExtraError(400, 'Invalid request');
    await checkPerson(env, fetcher, b.token);
    const s = await openCheckout(env, fetcher, { kind: 'move_up', returnUrl, metadata: { request_id: b.priority_id } });
    await rpc(env, fetcher, 'extras_open_checkout', { p_kind: 'move_up', p_checkout: s.id, p_user: user, p_device: device, p_note: null, p_request: b.priority_id });
    return respond({ url: s.url });
  } catch (e) {
    return respond({ error: e instanceof ExtraError ? e.message : 'Service temporarily unavailable' }, e instanceof ExtraError ? e.status : 502);
  }
}
