// Natural voice (Cloudflare Workers AI, Deepgram Aura-2, free daily allowance) for:
//   GET /api/voice-ad/audio        — the voice ad that plays every 4 songs (made once, kept 30 days)
//   GET /api/notes/:request/audio  — a guest's voice message, read before their song (made once per song)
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

export async function voiceAudioRoute(request, env, fetcher, respond) {
  if (request.method !== 'GET') return null;
  const path = new URL(request.url).pathname;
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
