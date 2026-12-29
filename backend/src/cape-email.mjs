// An email left on the Revival Cape page (kinsppl/bluejesus). It is checked by the spam check
// (Turnstile), then sent to the admin on Telegram by the Bluejesus bot (secret CAPE_BOT_TOKEN).
// If that bot is not set up or cannot write, the Kinsmusic bot sends it instead, so no email is lost.
// Nothing is stored here.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export async function capeEmailRoute(request, env, fetcher, respond){
  if (new URL(request.url).pathname !== '/api/cape/email') return null;
  if (request.method !== 'POST') return respond({error:'Method not allowed'},405);
  if (!env.TURNSTILE_SECRET || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ADMIN_ID) return respond({error:'Sign up unavailable'},503);
  try {
    const raw = await request.text();
    if (raw.length > 4096) return respond({error:'Request too large'},413);
    let b; try { b = JSON.parse(raw); } catch { return respond({error:'Invalid email'},400); }
    const email = typeof b?.email === 'string' ? b.email.trim().toLowerCase() : '';
    if (email.length > 254 || !EMAIL.test(email) || typeof b?.token !== 'string') return respond({error:'Invalid email'},400);
    const v = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:b.token})});
    const proof = await v.json();
    if (!v.ok || !proof.success || (env.TURNSTILE_HOSTNAME&&!String(env.TURNSTILE_HOSTNAME).split(',').map(h=>h.trim()).includes(proof.hostname))) return respond({error:'Verification failed'},403);
    const text = '🧥 New cape guardian\n\n'+email+'\n\nCame from: '+(b.from === 'map' ? 'the map' : 'the website')+'\n#cape';
    const send = bot => fetcher('https://api.telegram.org/bot'+bot+'/sendMessage',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:env.TELEGRAM_ADMIN_ID,text,link_preview_options:{is_disabled:true}})}).then(r => r.ok, () => false);
    if (!(env.CAPE_BOT_TOKEN && await send(env.CAPE_BOT_TOKEN)) && !await send(env.TELEGRAM_BOT_TOKEN)) return respond({error:'Telegram unavailable'},502);
    return respond({ok:true},201);
  } catch { return respond({error:'Sign up failed'},502); }
}
