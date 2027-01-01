// Owner controls on the website, behind a password only the owner knows.
// The password lives only in the Worker secret ADMIN_PASSWORD; phones never see it. Wrong tries are
// limited to 5 in 15 minutes per connection, and 20 in an hour from everyone (supabase/stop-robots.sql).
//   POST /api/admin/action {password, slug, action:'remove'|'archive'|'restore', id}
//     remove  — a guest's waiting request (id = request uuid)
//     archive — take an auto song out of the auto playlist (id = 'default-N')
//     restore — put an archived auto song back (id = 'default-N')
//     skip    — end the song that is playing now, for everyone (no id)
//     pause / resume — freeze or carry on the queue for everyone (same as Telegram Pause/Resume)
//     location — the host's phone says where the show is (lat, lng); saves the place name guests see
//     requeue — a History song straight back into the queue (id = request uuid)
//     add_default — a History song into the auto songs (id = request uuid)
//     purge — delete a hidden auto song for good (id = 'default-N')
//   GET /api/sessions/:slug/history — guest requests of the last 14 days (no auto songs)
//   GET /api/defaults/archived      — archived auto songs
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9-]{3,80}$/;
const enc = new TextEncoder();
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function same(a, b) { const [x, y] = await Promise.all([sha(a), sha(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0; }
const hex = b => [...b].map(v => v.toString(16).padStart(2, '0')).join('');

function db(env, fetcher) {
  const headers = {apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY};
  return {
    async rpc(name, args) {
      const r = await fetcher(new URL('/rest/v1/rpc/' + name, env.SUPABASE_URL), {method: 'POST', headers: {...headers, 'content-type': 'application/json', 'Content-Profile': 'kinsmusic'}, body: JSON.stringify(args)});
      const body = await r.json().catch(() => null);
      if (!r.ok) throw Object.assign(new Error(body?.message || 'database error'), {status: r.status});
      return body;
    },
    async patch(table, params, body) {
      const u = new URL('/rest/v1/' + table, env.SUPABASE_URL); u.search = new URLSearchParams(params).toString();
      const r = await fetcher(u, {method: 'PATCH', headers: {...headers, 'content-type': 'application/json', 'Content-Profile': 'kinsmusic', prefer: 'return=minimal'}, body: JSON.stringify(body)});
      if (!r.ok) throw new Error('database error');
    },
    async read(table, params) {
      const u = new URL('/rest/v1/' + table, env.SUPABASE_URL); u.search = new URLSearchParams(params).toString();
      const r = await fetcher(u, {headers: {...headers, 'Accept-Profile': 'kinsmusic'}});
      if (!r.ok) throw new Error('database error');
      return r.json();
    }
  };
}

/** Metres between two points (haversine). */
export function distance(a1, o1, a2, o2) {
  const r = Math.PI / 180, x = Math.sin((a2 - a1) * r / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin((o2 - o1) * r / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(x));
}

/**
 * The place name guests see, from OpenStreetMap (Nominatim, free, at most a few calls an hour from the host).
 * A named place first (a square, a park, a station), else the street and the area. Null if nothing is found.
 */
export async function placeName(lat, lng, fetcher) {
  try {
    const u = new URL('https://nominatim.openstreetmap.org/reverse');
    u.search = new URLSearchParams({format: 'jsonv2', lat: String(lat), lon: String(lng), zoom: '18', 'accept-language': 'en'}).toString();
    const r = await fetcher(u, {headers: {'user-agent': 'Kinsmusic/1.0 (https://music.kinsppl.com)'}, signal: AbortSignal.timeout(6000)});
    if (!r.ok) return null;
    const j = await r.json();
    const a = j?.address || {};
    const named = typeof j?.name === 'string' && j.name.trim() ? j.name.trim() : '';
    if (named && !/^\d/.test(named)) return named.slice(0, 60);
    const area = a.neighbourhood || a.suburb || a.quarter || a.city_district || '';
    const road = a.road || a.pedestrian || a.footway || '';
    return [road, area].filter(Boolean).join(', ').slice(0, 60) || null;
  } catch { return null; }
}

export async function adminWebRoute(request, env, fetcher, respond) {
  const url = new URL(request.url);
  const d = db(env, fetcher);
  if (url.pathname === '/api/defaults/archived' && request.method === 'GET') {
    try { return respond({songs: (await d.read('default_songs', {select: 'id,video_id,title,label,channel_title,duration_seconds,thumbnail_url,archived_at', status: 'eq.archived', order: 'archived_at.desc', limit: '200'})).map(s => ({...s, id: 'default-' + s.id, title: s.title || s.label}))}); }
    catch { return respond({error: 'Archived songs unavailable'}, 502); }
  }
  const h = /^\/api\/sessions\/([a-z0-9-]{3,80})\/history$/.exec(url.pathname);
  if (h && request.method === 'GET') {
    try {
      const [session] = await d.read('sessions', {select: 'id', slug: 'eq.' + h[1], limit: '1'});
      if (!session) return respond({error: 'Room not found'}, 404);
      const since = new Date(Date.now() - 14 * 864e5).toISOString();
      const songs = await d.read('song_requests', {select: 'id,video_id,title,channel_title,duration_seconds,thumbnail_url,status,created_at', session_id: 'eq.' + session.id, is_default: 'is.false', created_at: 'gte.' + since, order: 'created_at.desc', limit: '300'});
      return respond({songs});
    } catch { return respond({error: 'History unavailable'}, 502); }
  }
  if (url.pathname !== '/api/admin/action' || request.method !== 'POST') return null;
  if (!env.ADMIN_PASSWORD) return respond({error: "The admin password isn't set up yet"}, 503);
  let b; try { b = await request.json(); } catch { return respond({error: 'Invalid request'}, 400); }
  const password = typeof b?.password === 'string' ? b.password : '';
  const action = b?.action, id = String(b?.id || ''), slug = String(b?.slug || '');
  if (!['remove', 'archive', 'restore', 'skip', 'pause', 'resume', 'erase', 'location', 'requeue', 'add_default', 'purge'].includes(action)) return respond({error: 'Invalid action'}, 400);
  const key = hex(await sha('admin:' + (request.headers.get('cf-connecting-ip') || 'unknown'))).slice(0, 32);
  try {
    // Counted before it is checked, so many guesses at the same moment can't slip through together.
    if (!(await d.rpc('admin_password_check', {p_key: key, p_failed: true}))) return respond({error: 'Too many wrong tries. Please try again later.'}, 429);
    if (!password || !(await same(password, env.ADMIN_PASSWORD))) return respond({error: 'Wrong password'}, 401);
    await d.rpc('admin_password_ok', {p_key: key});   // the right password: not a wrong try after all
    if (action === 'pause' || action === 'resume') {
      if (!slugPattern.test(slug)) return respond({error: 'Invalid room'}, 400);
      const r = await d.rpc('room_pause', {p_actor: 'website', p_slug: slug, p_pause: action === 'pause'});
      return respond({ok: true, ...(r && typeof r === 'object' ? r : {})});
    }
    if (action === 'location') {
      if (!slugPattern.test(slug)) return respond({error: 'Invalid room'}, 400);
      const lat = Number(b?.lat), lng = Number(b?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return respond({error: 'Invalid location'}, 400);
      // Rounded to 4 decimals (about 11 m): enough to find the show, not a precise trail.
      const rl = Math.round(lat * 1e4) / 1e4, rg = Math.round(lng * 1e4) / 1e4;
      const [s] = await d.read('sessions', {select: 'id,place,place_lat,place_lng', slug: 'eq.' + slug, limit: '1'});
      if (!s) return respond({error: 'Room not found'}, 404);
      // Same spot as before (under 50 m): keep the name, only say it is fresh.
      const near = s.place && Number.isFinite(s.place_lat) && distance(rl, rg, s.place_lat, s.place_lng) < 50;
      const place = near ? s.place : await placeName(rl, rg, fetcher);
      await d.patch('sessions', {id: 'eq.' + s.id}, {place, place_lat: rl, place_lng: rg, place_updated_at: new Date().toISOString()});
      return respond({ok: true, place});
    }
    if (action === 'skip') {
      if (!slugPattern.test(slug)) return respond({error: 'Invalid room'}, 400);
      await d.rpc('admin_queue', {p_actor: 'website', p_slug: slug, p_action: 'skip', p_request: null});
      return respond({ok: true, skipped: true});
    }
    if (action === 'erase') {
      // A guest asked for their data to be deleted: the request, its note and its voice message.
      if (!uuid.test(id)) return respond({error: 'Invalid song'}, 400);
      const r = await d.rpc('admin_erase_request', {p_id: id});
      return respond({ok: true, ...r});
    }
    if (action === 'requeue') {
      // A song from History, straight back into the queue (no ad: the owner is asking).
      if (!uuid.test(id) || !slugPattern.test(slug)) return respond({error: 'Invalid song'}, 400);
      const [s] = await d.read('song_requests', {select: 'video_id,title,channel_title,duration_seconds,thumbnail_url', id: 'eq.' + id, limit: '1'});
      if (!s?.video_id) return respond({error: 'That song was already changed'}, 409);
      const newId = await d.rpc('submit_noted_song', {p_slug: slug, p_video_id: s.video_id, p_title: s.title, p_channel: s.channel_title || '', p_duration: s.duration_seconds, p_thumbnail: s.thumbnail_url, p_guest_hash: 'admin:website', p_user: null, p_note: null});
      return respond({ok: true, id: newId});
    }
    if (action === 'add_default') {
      // A song from History into the auto songs (or back in, if it was hidden).
      if (!uuid.test(id)) return respond({error: 'Invalid song'}, 400);
      const r = await d.rpc('add_default_from_request', {p_request: id});
      if (r === 'not_found') return respond({error: 'That song was already changed'}, 409);
      return respond({ok: true, result: r});
    }
    if (action === 'remove') {
      if (!uuid.test(id) || !slugPattern.test(slug)) return respond({error: 'Invalid song'}, 400);
      await d.rpc('admin_queue', {p_actor: 'website', p_slug: slug, p_action: 'remove', p_request: id});
      return respond({ok: true, removed: id});
    }
    const n = /^default-(\d{1,9})$/.exec(id);
    if (!n) return respond({error: 'Invalid song'}, 400);
    if (action === 'purge') {
      // Delete a hidden auto song for good (only hidden ones, so a song can't vanish from the playlist by mistake).
      const r = await d.rpc('admin_delete_default', {p_id: Number(n[1])});
      if (!r) return respond({error: 'That song was already changed'}, 409);
      return respond({ok: true, deleted: true});
    }
    const r = await d.rpc('admin_archive_default', {p_id: Number(n[1]), p_archive: action === 'archive'});
    return respond({ok: true, ...r});
  } catch (e) {
    const m = String(e?.message || '');
    if (/queued request required/.test(m)) return respond({error: 'That song is already playing or gone'}, 409);
    if (/no current song/.test(m)) return respond({error: 'Nothing is playing right now'}, 409);
    if (/song not found/.test(m)) return respond({error: 'That song was already changed'}, 409);
    return respond({error: 'That didn\u2019t work, try again'}, 502);
  }
}
