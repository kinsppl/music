// A neighbour's noise report. It is checked by the spam check (Turnstile), then sent to the
// admin on Telegram with the phone's sound reading and the Toronto limit for that time of day.
// Nothing is stored.
const REASONS = {loud:'Too loud', bass:'Too much bass', late:'Too late at night', other:'Something else'};
const slugPattern = /^[a-z0-9-]{3,80}$/;
function torontoParts(date){
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',hour:'numeric',hour12:false,month:'short',day:'numeric',minute:'2-digit'}).formatToParts(date).map(p=>[p.type,p.value]));
  return {hour:Number(parts.hour)%24, label:parts.month+' '+parts.day+', '+String(Number(parts.hour)%24).padStart(2,'0')+':'+parts.minute};
}
export function noiseLimit(date){
  const {hour} = torontoParts(date);
  return hour >= 7 && hour < 23 ? {db:55, window:'7 am to 11 pm'} : {db:50, window:'11 pm to 7 am'};
}
const level = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 130 ? Math.round(v) : null;
export async function noiseReportRoute(request, env, fetcher, respond, now = () => new Date()){
  if (new URL(request.url).pathname !== '/api/noise/report') return null;
  if (request.method !== 'POST') return respond({error:'Method not allowed'},405);
  if (!env.TURNSTILE_SECRET || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ADMIN_ID) return respond({error:'Reports unavailable'},503);
  try {
    const raw = await request.text();
    if (raw.length > 4096) return respond({error:'Request too large'},413);
    let b; try { b = JSON.parse(raw); } catch { return respond({error:'Invalid report'},400); }
    const reason = REASONS[b?.reason];
    const note = typeof b?.note === 'string' ? b.note.trim() : '';
    const contact = typeof b?.contact === 'string' ? b.contact.trim() : '';
    const session = typeof b?.session === 'string' && slugPattern.test(b.session) ? b.session : 'unknown';
    const peak = level(b?.peak), average = level(b?.average);
    const seconds = typeof b?.seconds === 'number' && Number.isFinite(b.seconds) ? Math.max(0, Math.min(3600, Math.round(b.seconds))) : 0;
    if (!reason || [...note].length > 500 || [...contact].length > 200 || typeof b?.token !== 'string') return respond({error:'Invalid report'},400);
    const v = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:b.token})});
    const proof = await v.json();
    if (!v.ok || !proof.success || (env.TURNSTILE_HOSTNAME&&!String(env.TURNSTILE_HOSTNAME).split(',').map(h=>h.trim()).includes(proof.hostname))) return respond({error:'Verification failed'},403);
    const date = now(), limit = noiseLimit(date), when = torontoParts(date).label;
    const reading = peak === null
      ? 'No sound reading (they did not measure)'
      : 'Phone reading (estimate): loudest '+peak+' dB, average '+(average ?? peak)+' dB over '+seconds+' s'+(peak > limit.db ? ' (over the limit)' : '');
    const text = [
      'Noise report — '+session,
      '',
      'Problem: '+reason,
      reading,
      'Limit right now: '+limit.db+' dB ('+limit.window+')',
      note ? 'Note: '+note : null,
      contact ? 'Contact: '+contact : 'Contact: none given',
      'Sent: '+when+' (Toronto time)',
    ].filter(line => line !== null).join('\n');
    const sent = await fetcher('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendMessage',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:env.TELEGRAM_ADMIN_ID,text})});
    if (!sent.ok) return respond({error:'Telegram unavailable'},502);
    return respond({ok:true},201);
  } catch { return respond({error:'Report failed'},502); }
}
