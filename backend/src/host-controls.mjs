// Host mode. A signed-in host can check that they are a host, skip the song playing, jump to any
// point in it (every phone follows) and remove songs from the queue. Everyone else is refused.
const slugPattern = /^[a-z0-9-]{3,80}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function hostControlsRoute(request, env, fetcher, respond) {
  const path = new URL(request.url).pathname;
  const me = path === '/api/host/me';
  const control = /^\/api\/host\/rooms\/([^/]+)\/control$/.exec(path);
  if (!me && !control) return null;
  if (request.method !== 'POST') return respond({error:'Method not allowed'},405);
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return respond({error:'Host mode not configured'},503);
  const auth = request.headers.get('authorization');
  if (!auth || !/^Bearer \S+$/.test(auth)) return respond({error:'Sign in required'},401);
  try {
    const who = await fetcher(new URL('/auth/v1/user', env.SUPABASE_URL), {headers:{apikey:env.SUPABASE_ANON_KEY, authorization:auth}});
    if (!who.ok) return respond({error:'Sign in again'},401);
    const user = (await who.json())?.id;
    if (!UUID.test(user || '')) return respond({error:'Sign in again'},401);
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    const rpc = async (name, args) => {
      const r = await fetcher(new URL('/rest/v1/rpc/'+name, env.SUPABASE_URL), {method:'POST', headers:{apikey:key, authorization:'Bearer '+key, 'content-type':'application/json', 'Content-Profile':'kinsmusic'}, body:JSON.stringify(args)});
      const t = await r.text(); const d = t ? JSON.parse(t) : null;
      if (!r.ok) { const e = Error(d?.message || 'Database operation failed'); e.status = d?.code === '42501' ? 403 : 502; throw e; }
      return d;
    };
    if (me) return respond({host: await rpc('is_host', {p_user:user}) === true});
    const slug = control[1];
    if (!slugPattern.test(slug)) return respond({error:'Invalid room'},400);
    const raw = await request.text(); if (raw.length > 1024) return respond({error:'Request too large'},413);
    let b; try { b = JSON.parse(raw); } catch { return respond({error:'Invalid request'},400); }
    let done;
    if (b?.action === 'skip') done = await rpc('host_skip', {p_user:user, p_slug:slug});
    else if (b?.action === 'seek' && Number.isFinite(b.position) && b.position >= 0 && b.position <= 3600) done = await rpc('host_seek', {p_user:user, p_slug:slug, p_position:Math.round(b.position)});
    else if (b?.action === 'remove' && UUID.test(b.request_id || '')) done = await rpc('host_remove', {p_user:user, p_slug:slug, p_request:b.request_id});
    else return respond({error:'Invalid host action'},400);
    return respond({ok: done === true});
  } catch (e) {
    return respond({error: e?.status === 403 ? 'Only the host can do this' : 'Host action failed'}, e?.status === 403 ? 403 : 502);
  }
}
