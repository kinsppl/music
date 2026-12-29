import {announcementRoute} from './announcement-route.mjs';
import {serviceRoute} from './services.mjs';
import {noiseReportRoute} from './noise-report.mjs';
import {capeEmailRoute} from './cape-email.mjs';
import {resolveDefaultSongs} from './default-playlist.mjs';
import {playbackRoute} from './host-playback.mjs';
import {musicRoute} from './music.mjs';
import {extrasRoute,settleExtras} from './extras.mjs';
import {adminWebRoute} from './admin-web.mjs';
import {voiceAudioRoute} from './voice-audio.mjs';
import {pauseAfterPermitHours, purgeOldYoutubeData} from './privacy-cleanup.mjs';
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {status, headers: {'content-type':'application/json; charset=utf-8','cache-control':'no-store', ...headers}});
const slugPattern = /^[a-z0-9-]{3,80}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createWorker(fetcher = fetch) {
  return {
  // Every 10 minutes: drop holds for songs that were removed, never played, or left too long.
  async scheduled(event, env, ctx) { ctx.waitUntil(settleExtras(env, fetcher).catch(() => 0)); ctx.waitUntil(purgeOldYoutubeData(env, fetcher, event.scheduledTime).catch(() => null)); ctx.waitUntil(pauseAfterPermitHours(env, fetcher).catch(() => null)); },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = origin && allowed.includes(origin) ? {'access-control-allow-origin':origin,'vary':'Origin'} : {};
    const respond = (body,status=200,extra={}) => json(body,status,{...cors,...extra});
    if (!(url.pathname === '/api/telegram/setup' && request.method === 'POST') && origin && !allowed.includes(origin) && origin !== url.origin) return respond({error:'Origin not allowed'},403);
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:{...cors,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'Content-Type, Authorization'}});
    if (url.pathname === '/api/telegram/setup' && request.method === 'POST') {
      const secret = env.TELEGRAM_WEBHOOK_SECRET;
      if (!secret || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ADMIN_ID) return respond({error:'Telegram configuration incomplete'},503);
      if (request.headers.get('authorization') !== 'Bearer '+secret) return respond({error:'Unauthorized'},403);
      try {
        const base = 'https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN.trim();
        const identity = await fetcher(base+'/getMe');
        const bot = await identity.json();
        if (!identity.ok || !bot.ok) return respond({error:'Telegram token rejected',telegram_status:identity.status},502);
        const result = await fetcher(base+'/setWebhook',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:'https://music.kinsppl.workers.dev/api/telegram/webhook',secret_token:secret})});
        const data = await result.json();
        return respond({ok:result.ok && data.ok === true,bot:bot.result.username,telegram_status:result.status},result.ok && data.ok ? 200 : 502);
      } catch { return respond({error:'Telegram request failed'},502); }
    }
    const announcement = await announcementRoute(request, env, fetcher, respond);
    if (announcement) return announcement;
    const noise = await noiseReportRoute(request, env, fetcher, respond);
    if (noise) return noise;
    const cape = await capeEmailRoute(request, env, fetcher, respond);
    if (cape) return cape;
    const admin = await adminWebRoute(request, env, fetcher, respond);
    if (admin) return admin;
    const voice = await voiceAudioRoute(request, env, fetcher, respond);
    if (voice) return voice;
    const service = await serviceRoute(request, env, fetcher, respond);
    if (service) return service;
    const playback = await playbackRoute(request, env, fetcher, respond);
    if (playback) return playback;
    const extras = await extrasRoute(request, env, fetcher, respond);
    if (extras) return extras;
    const music = await musicRoute(request, env, fetcher, respond, ctx);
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
    // Radio clock: before answering, end any song whose time is up and start the next one,
    // so every phone sees the same song. Then take or drop the $1 holds that just became due.
    if (env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const tick = await fetcher(new URL('/rest/v1/rpc/radio_tick',env.SUPABASE_URL),{method:'POST',headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,authorization:`Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,'content-type':'application/json','Content-Profile':'kinsmusic'},body:JSON.stringify({p_slug:slug}),signal:AbortSignal.timeout(8000)});
        const changes = tick.ok ? await tick.json() : 0;
        if (changes > 0) { const settle = settleExtras(env, fetcher).catch(() => 0); if (ctx?.waitUntil) ctx.waitUntil(settle); else await settle; }
      } catch { /* the queue still answers if the clock can't run */ }
      // Find any default playlist songs on YouTube that haven't been checked yet (at most every 10 minutes).
      const found = resolveDefaultSongs(env, fetcher).catch(() => 0);
      if (ctx?.waitUntil) ctx.waitUntil(found); else await found;
    }
    // The default playlist songs coming up next, shown at the end of the queue. Empty if unavailable.
    async function upcomingDefaults(sessionId) {
      if (!env.SUPABASE_SERVICE_ROLE_KEY) return [];
      try {
        const r = await fetcher(new URL('/rest/v1/rpc/upcoming_defaults',env.SUPABASE_URL),{method:'POST',headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,authorization:`Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,'content-type':'application/json','Content-Profile':'kinsmusic'},body:JSON.stringify({p_session:sessionId,p_limit:20}),signal:AbortSignal.timeout(8000)});
        const rows = r.ok ? await r.json() : [];
        return Array.isArray(rows) ? rows : [];
      } catch { return []; }
    }
    try {
      const sessions = await read('sessions',{select:'id,slug,venue,status,submissions_open,place,place_lat,place_lng,place_updated_at',slug:`eq.${slug}`,status:'eq.open',limit:'1'});
      if (!sessions.length) return respond({error:'Session not found'},404);
      const session = sessions[0];
      if (!uuidPattern.test(session.id)) throw new Error('Invalid database session identifier');
      const filter = {session_id:`eq.${session.id}`};
      const [songs,states,ads,history,defaults] = await Promise.all([
        read('song_requests',{...filter,select:'id,video_id,title,channel_title,duration_seconds,thumbnail_url,position,status,started_at,public_note,announcement_text,is_default',status:'in.(queued,playing)',order:'priority_rank.desc,position.asc',limit:'200'}),
        read('playback_state',{...filter,select:'current_request_id,status,revision,updated_at,paused_at',limit:'1'}),
        read('published_ads',{select:'id,business_name,banner_url,destination_url',or:`(session_id.is.null,session_id.eq.${session.id})`,limit:'20'}),
        read('song_requests',{...filter,select:'id,title,channel_title,duration_seconds,finished_at,public_note',status:'eq.played',order:'finished_at.desc',limit:'50'}),
        upcomingDefaults(session.id)
      ]);
      // How many songs have started since the last voice ad (it plays after every 2), so the queue can
      // show the "add your song" tile exactly where the ad will play.
      let songs_since_ad = 0;
      try {
        const lastAd = await read('song_requests',{...filter,select:'started_at',is_default:'eq.true',video_id:'is.null',started_at:'not.is.null',order:'started_at.desc',limit:'1'});
        // The count starts fresh when the host presses Start queue (resumed_at), the same rule as radio_tick.
        // While paused nothing has started yet: only the song waiting to carry on counts.
        let resumed = null;
        try { resumed = (await read('playback_state',{...filter,select:'resumed_at',limit:'1'}))[0]?.resumed_at || null; } catch {}
        const from = [lastAd[0]?.started_at, resumed].filter(Boolean).sort((a,b)=>Date.parse(a)-Date.parse(b)).pop();
        if (states[0]?.paused_at) songs_since_ad = songs.some(x=>x.status==='playing'&&x.video_id) ? 1 : 0;
        else {
          const since = {...filter,select:'id',video_id:'not.is.null',status:'in.(played,skipped,playing)',limit:'2'};
          if (from) since.started_at = `gte.${from}`;
          songs_since_ad = (await read('song_requests',since)).length;
        }
      } catch {}
      // `now` lets every phone line up its clock with the server's, so they all play the same second.
      return respond({session, songs, defaults, ads, history, playback:states[0] || null, songs_since_ad, now:new Date().toISOString()});
    } catch { return respond({error:'Queue temporarily unavailable'},502); }
  }};
}
export default createWorker();
