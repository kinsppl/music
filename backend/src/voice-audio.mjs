// Natural voice (Cloudflare Workers AI, Deepgram Aura-2, free daily allowance) for:
//   GET /api/voice-ad/audio        — the voice ad that plays every 4 songs (made once, kept 30 days)
//   GET /api/notes/:request/audio  — a guest's voice message, read before their song (made once per song)
//   POST /api/notes/:request/played — a listening phone says the message was heard, so the guest's $1 can be taken
// Each sound is made once and kept in Cloudflare's cache, so replays and other phones cost nothing.
import {generateAnnouncementAudio} from './announcement-audio.mjs';
export const AD_TEXT = 'Are you enjoying the music? Play your favourite song live, for free. Scan the QR code to add your song to the queue! Sign up for Kinsppl, an experience sharing platform.';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function cached(key, make, respond) {
  const cache = globalThis.caches?.default;
  const req = new Request('https://voice.kinsmusic/' + key);
  const hit = cache && await cache.match(req);
  const headers = new Headers(respond({}).headers);
  headers.set('content-type', 'audio/mpeg');
  if (hit) return new Response(hit.body, {headers});
  const blob = await make();
  const keep = new Response(blob, {headers: {'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=2592000'}});
  if (cache) await cache.put(req, keep.clone());
  return new Response(keep.body, {headers});
}

/** Makes a guest's message audio as soon as their song is added, so it is ready (and cached) long before the song starts. */
export async function warmNoteAudio(env, fetcher, id) {
  if (!uuid.test(id || '') || !env.AI) return;
  const cache = globalThis.caches?.default;
  const req = new Request('https://voice.kinsmusic/note/' + id);
  if (!cache || await cache.match(req)) return;
  const u = new URL('/rest/v1/song_requests', env.SUPABASE_URL);
  u.search = new URLSearchParams({select: 'public_note', id: 'eq.' + id, limit: '1'}).toString();
  const r = await fetcher(u, {headers: {apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'Accept-Profile': 'kinsmusic'}});
  const note = r.ok ? (await r.json())[0]?.public_note?.trim() : '';
  if (!note) return;
  const blob = await generateAnnouncementAudio(env.AI, note.slice(0, 200));
  await cache.put(req, new Response(blob, {headers: {'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=2592000'}}));
}

export async function voiceAudioRoute(request, env, fetcher, respond) {
  const path = new URL(request.url).pathname;
  if (request.method === 'POST') {
    const p = /^\/api\/notes\/([0-9a-f-]{36})\/played$/i.exec(path);
    if (!p || !uuid.test(p[1])) return null;
    try {
      const r = await fetcher(new URL('/rest/v1/rpc/note_played', env.SUPABASE_URL), {method: 'POST', headers: {apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'content-type': 'application/json', 'Content-Profile': 'kinsmusic'}, body: JSON.stringify({p_id: p[1]})});
      if (!r.ok) return respond({error: 'Could not record'}, 502);
      return respond({ok: (await r.json()) === true});
    } catch { return respond({error: 'Could not record'}, 502); }
  }
  if (request.method !== 'GET') return null;
  try {
    if (path === '/api/voice-ad/audio') return await cached('ad/v1', () => generateAnnouncementAudio(env.AI, AD_TEXT), respond);
    const m = /^\/api\/notes\/([0-9a-f-]{36})\/audio$/i.exec(path);
    if (!m || !uuid.test(m[1])) return null;
    return await cached('note/' + m[1], async () => {
      const u = new URL('/rest/v1/song_requests', env.SUPABASE_URL);
      u.search = new URLSearchParams({select: 'public_note', id: 'eq.' + m[1], limit: '1'}).toString();
      const r = await fetcher(u, {headers: {apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'Accept-Profile': 'kinsmusic'}});
      const note = r.ok ? (await r.json())[0]?.public_note?.trim() : '';
      if (!note) throw new Error('no message');
      return generateAnnouncementAudio(env.AI, note.slice(0, 200));
    }, respond);
  } catch {
    return respond({error: 'Voice unavailable'}, 502);
  }
}
