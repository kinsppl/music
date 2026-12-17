// The default playlist: songs that play when nobody has requested anything. The list lives in
// kinsmusic.default_songs. This finds each song on YouTube once (search, then its length) and
// saves it, so the radio clock (radio_tick) can play it. Songs it can't find are marked missing.
import {reviewSong} from './song-check.mjs';
import {normalizeVideo} from './music.mjs';
const ID = /^[A-Za-z0-9_-]{11}$/;
let lastCheck = 0;
const EVERY_MS = 10 * 60 * 1000; // look for unchecked songs at most every 10 minutes

export async function resolveDefaultSongs(env, fetcher, now = Date.now()) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.YOUTUBE_API_KEY) return 0;
  if (now - lastCheck < EVERY_MS) return 0;
  lastCheck = now;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = {apikey:key, authorization:'Bearer '+key, 'content-type':'application/json', 'Content-Profile':'kinsmusic', 'Accept-Profile':'kinsmusic'};
  const rpc = async (name, args) => {
    const r = await fetcher(new URL('/rest/v1/rpc/'+name, env.SUPABASE_URL), {method:'POST', headers, body:JSON.stringify(args)});
    if (!r.ok) throw Error('Database operation failed');
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  const list = new URL('/rest/v1/default_songs', env.SUPABASE_URL);
  list.search = new URLSearchParams({select:'id,query,video_id', status:'eq.pending', order:'id', limit:'25'}).toString();
  const r = await fetcher(list, {headers});
  if (!r.ok) return 0;
  const pending = await r.json();
  if (!Array.isArray(pending) || !pending.length) return 0;
  const youtube = async (endpoint, params) => {
    const operation = endpoint === 'search' ? 'youtube_search' : 'youtube_video';
    const limit = Number(endpoint === 'search' ? env.YOUTUBE_SEARCH_LIMIT || 100 : env.YOUTUBE_VIDEO_LIMIT || 5000);
    if (!await rpc('reserve_api_quota', {p_operation:operation, p_limit:limit})) return null;
    if (!await rpc('reserve_youtube_units', {p_units:endpoint === 'search' ? 100 : 1, p_budget:Number(env.YOUTUBE_DAILY_UNITS || 10000)})) return null;
    const target = new URL('https://www.googleapis.com/youtube/v3/'+endpoint);
    target.search = new URLSearchParams({...params, key:env.YOUTUBE_API_KEY}).toString();
    const res = await fetcher(target);
    return res.ok ? res.json() : null;
  };
  // 1. Songs with no video yet: search YouTube for the best match.
  const ids = new Map();
  for (const song of pending) {
    if (ID.test(song.video_id || '')) { ids.set(song.id, song.video_id); continue; }
    const found = await youtube('search', {part:'snippet', type:'video', videoEmbeddable:'true', videoSyndicated:'true', maxResults:'1', q:song.query});
    if (!found) return 0; // quota used up for today: try again later
    const id = found.items?.[0]?.id?.videoId;
    if (ID.test(id || '')) ids.set(song.id, id);
  }
  // 2. Look up every video's title and length in one call.
  const wanted = [...new Set(ids.values())];
  const details = wanted.length ? await youtube('videos', {part:'snippet,contentDetails,status,topicDetails', id:wanted.join(',')}) : {items:[]};
  if (!details) return 0;
  // Same checks as guest songs: music, 1 to 7 minutes, clean. A song that fails is saved as missing.
  const byId = new Map((details.items || []).map(item => { const v = normalizeVideo(item); return v && reviewSong(item, v.duration_seconds).ok ? v : null; }).filter(Boolean).map(v => [v.video_id, v]));
  // 3. Save each one. A song that can't play (not found, not embeddable, longer than an hour) is marked missing.
  let saved = 0;
  for (const song of pending) {
    const v = byId.get(ids.get(song.id));
    await rpc('save_default_song', {p_id:song.id, p_video:v?.video_id ?? null, p_title:v?.title ?? null, p_channel:v?.channel_title ?? '', p_duration:v?.duration_seconds ?? null, p_thumbnail:v?.thumbnail_url ?? null});
    saved += 1;
  }
  return saved;
}
export function resetDefaultCheck() { lastCheck = 0; }
