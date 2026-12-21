// Once a day (from the 10-minute timer): delete finished requests older than 30 days and mark old
// auto-song details to be looked up again, as YouTube's API policies require. See supabase/privacy-cleanup.sql.
export async function purgeOldYoutubeData(env, fetcher, when = Date.now()) {
  const d = new Date(when);
  if (d.getUTCHours() !== 9 || d.getUTCMinutes() >= 10) return null; // 4 a.m. Toronto, once a day
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const r = await fetcher(new URL('/rest/v1/rpc/purge_old_youtube_data', env.SUPABASE_URL), {
    method: 'POST',
    headers: {apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'content-type': 'application/json', 'Content-Profile': 'kinsmusic'},
    body: '{}',
  });
  return r.ok ? r.json() : null;
}

/** Every 10 minutes: from 8 p.m. Toronto time (the end of the permit hours), pause any queue still playing. */
export async function pauseAfterPermitHours(env, fetcher) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const r = await fetcher(new URL('/rest/v1/rpc/pause_after_permit_hours', env.SUPABASE_URL), {
    method: 'POST',
    headers: {apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'content-type': 'application/json', 'Content-Profile': 'kinsmusic'},
    body: '{}',
  });
  return r.ok ? r.json() : null;
}
