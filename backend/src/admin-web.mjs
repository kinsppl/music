// Owner controls on the website, behind a password only the owner knows.
// The password lives only in the Worker secret ADMIN_PASSWORD; phones never see it. Wrong tries are
// limited to 5 in 15 minutes per connection (kinsmusic.admin_password_check).
//   POST /api/admin/action {password, slug, action:'remove'|'archive'|'restore', id}
//     remove  — a guest's waiting request (id = request uuid)
//     archive — take an auto song out of the auto playlist (id = 'default-N')
//     restore — put an archived auto song back (id = 'default-N')
//     skip    — end the song that is playing now, for everyone (no id)
//     pause / resume — freeze or carry on the queue for everyone (same as Telegram Pause/Resume)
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
    async read(table, params) {
      const u = new URL('/rest/v1/' + table, env.SUPABASE_URL); u.search = new URLSearchParams(params).toString();
      const r = await fetcher(u, {headers: {...headers, 'Accept-Profile': 'kinsmusic'}});
      if (!r.ok) throw new Error('database error');
      return r.json();
    }
  };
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
  if (!['remove', 'archive', 'restore', 'skip', 'pause', 'resume', 'erase'].includes(action)) return respond({error: 'Invalid action'}, 400);
  const key = hex(await sha('admin:' + (request.headers.get('cf-connecting-ip') || 'unknown'))).slice(0, 32);
  try {
    if (!(await d.rpc('admin_password_check', {p_key: key, p_failed: false}))) return respond({error: 'Too many wrong tries. Wait 15 minutes, then try again.'}, 429);
    if (!password || !(await same(password, env.ADMIN_PASSWORD))) {
      const allowed = await d.rpc('admin_password_check', {p_key: key, p_failed: true});
      return respond({error: allowed ? 'Wrong password' : 'Too many wrong tries. Wait 15 minutes, then try again.'}, allowed ? 401 : 429);
    }
    if (action === 'pause' || action === 'resume') {
      if (!slugPattern.test(slug)) return respond({error: 'Invalid room'}, 400);
      const r = await d.rpc('room_pause', {p_actor: 'website', p_slug: slug, p_pause: action === 'pause'});
      return respond({ok: true, ...(r && typeof r === 'object' ? r : {})});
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
    if (action === 'remove') {
      if (!uuid.test(id) || !slugPattern.test(slug)) return respond({error: 'Invalid song'}, 400);
      await d.rpc('admin_queue', {p_actor: 'website', p_slug: slug, p_action: 'remove', p_request: id});
      return respond({ok: true, removed: id});
    }
    const n = /^default-(\d{1,9})$/.exec(id);
    if (!n) return respond({error: 'Invalid song'}, 400);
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
