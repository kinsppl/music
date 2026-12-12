import {serviceRoute} from './services.mjs';
import {playbackRoute} from './host-playback.mjs';
import {musicRoute} from './music.mjs';
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {status, headers: {'content-type':'application/json; charset=utf-8','cache-control':'no-store', ...headers}});
const slugPattern = /^[a-z0-9-]{3,80}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createWorker(fetcher = fetch) {
  return { async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = origin && allowed.includes(origin) ? {'access-control-allow-origin':origin,'vary':'Origin'} : {};
    const respond = (body,status=200,extra={}) => json(body,status,{...cors,...extra});
    if (origin && !allowed.includes(origin) && origin !== url.origin) return respond({error:'Origin not allowed'},403);
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:{...cors,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'Content-Type, Authorization'}});
    const service = await serviceRoute(request, env, fetcher, respond);
    if (service) return service;
    const playback = await playbackRoute(request, env, fetcher, respond);
    if (playback) return playback;
    const music = await musicRoute(request, env, fetcher, respond);
    if (music) return music;
    if (request.method !== 'GET') return respond({error:'Method not allowed'},405,{allow:'GET, OPTIONS'});
    if (url.pathname === '/api/health') return respond({status:'ok'});
    const match = /^\/api\/sessions\/([^/]+)\/queue$/.exec(url.pathname);
    if (!match) return respond({error:'Not found'},404);
    const slug = match[1];
    if (!slugPattern.test(slug)) return respond({error:'Invalid session'},400);
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return respond({error:'Database not configured'},503);
    async function read(table, params) {
      const target = new URL(`/rest/v1/${table}`,env.SUPABASE_URL);
      target.search = new URLSearchParams(params).toString();
      const result = await fetcher(target,{headers:{apikey:env.SUPABASE_ANON_KEY,authorization:`Bearer ${env.SUPABASE_ANON_KEY}`,'Accept-Profile':'kinsmusic'},signal:AbortSignal.timeout(8000)});
      if (!result.ok) throw new Error('Database request failed');
      const rows = await result.json();
      if (!Array.isArray(rows)) throw new Error('Unexpected database response');
      return rows;
    }
    try {
      const sessions = await read('sessions',{select:'id,slug,venue,status,submissions_open',slug:`eq.${slug}`,status:'eq.open',limit:'1'});
      if (!sessions.length) return respond({error:'Session not found'},404);
      const session = sessions[0];
      if (!uuidPattern.test(session.id)) throw new Error('Invalid database session identifier');
      const filter = {session_id:`eq.${session.id}`};
      const [songs,states,ads,history] = await Promise.all([
        read('song_requests',{...filter,select:'id,video_id,title,channel_title,duration_seconds,thumbnail_url,position,status,started_at,public_note',status:'in.(queued,playing)',order:'priority_rank.desc,position.asc',limit:'200'}),
        read('playback_state',{...filter,select:'current_request_id,status,revision,updated_at',limit:'1'}),
        read('published_ads',{select:'id,business_name,banner_url,destination_url',or:`(session_id.is.null,session_id.eq.${session.id})`,limit:'20'}),
        read('song_requests',{...filter,select:'id,title,channel_title,duration_seconds,finished_at,public_note',status:'eq.played',order:'finished_at.desc',limit:'50'})
      ]);
      return respond({session, songs, ads, history, playback:states[0] || null});
    } catch { return respond({error:'Queue temporarily unavailable'},502); }
  }};
}
export default createWorker();
