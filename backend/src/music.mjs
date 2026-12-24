import {reviewSong} from './song-check.mjs';
import {warmNoteAudio} from './voice-audio.mjs';
import {notifyRequest} from './telegram-requests.mjs';
import {checkAdTicket,confirmHold,deviceHash,stripe as stripeApi} from './extras.mjs';
const ID=/^[A-Za-z0-9_-]{11}$/;
export function videoId(input) {
 if(typeof input!=='string') return null;
 try { const u=new URL(input.trim()); if(u.protocol!=='https:'||u.username||u.password||u.port) return null;
 let id=null;
 if(u.hostname==='youtu.be') id=u.pathname.split('/')[1];
 else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(u.hostname)) id=u.pathname==='/watch'?u.searchParams.get('v'):/^\/(shorts|live|embed)\//.test(u.pathname)?u.pathname.split('/')[2]:null;
 return ID.test(id||'')?id:null;
 } catch {return null;}
}
export function durationSeconds(s) {const m=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s||'');return m?Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0):0;}
export function normalizeVideo(v){const seconds=durationSeconds(v?.contentDetails?.duration);if(!ID.test(v?.id||'')||v.status?.embeddable!==true||v.status?.privacyStatus!=='public'||v.snippet?.liveBroadcastContent!=='none'||seconds<1||seconds>3600||!v.snippet?.title)return null;return {video_id:v.id,title:v.snippet.title.slice(0,300),channel_title:v.snippet.channelTitle||'',duration_seconds:seconds,thumbnail_url:v.snippet.thumbnails?.medium?.url||null};}
class ApiError extends Error {constructor(status,message){super(message);this.status=status;}}
export async function musicRoute(request,env,fetcher,respond,ctx){
 const u=new URL(request.url);const search=u.pathname==='/api/music/search';const match=/^\/api\/sessions\/([a-z0-9-]{3,80})\/requests$/.exec(u.pathname);
 if(!search&&!match)return null;
 try {
 if(request.method!=='POST')throw new ApiError(405,'Method not allowed');
 if(!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY||!env.YOUTUBE_API_KEY||!env.TURNSTILE_SECRET||!env.GUEST_HASH_SECRET)throw new ApiError(503,'Music service not configured');
 const raw=await request.text();if(raw.length>8192)throw new ApiError(413,'Request too large');
 let body;try{body=JSON.parse(raw);}catch{throw new ApiError(400,'Invalid request');}
 if(!body||typeof body!=='object'||typeof body.token!=='string'||body.token.length>2048)throw new ApiError(400,'Verification required');
 const verify=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:body.token}),signal:AbortSignal.timeout(8000)});
 const proof=await verify.json();if(!verify.ok||!proof.success||(env.TURNSTILE_HOSTNAME&&!String(env.TURNSTILE_HOSTNAME).split(',').map(h=>h.trim()).includes(proof.hostname)))throw new ApiError(403,'Verification failed');
 async function rpc(name,args){const r=await fetcher(new URL('/rest/v1/rpc/'+name,env.SUPABASE_URL),{method:'POST',headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'content-type':'application/json','Content-Profile':'kinsmusic'},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)});const t=await r.text();const d=t?JSON.parse(t):null;if(!r.ok){if(d?.code==='23505')throw new ApiError(409,'Song already queued');if(d?.code==='P0001')throw new ApiError(409,'Queue unavailable or request limit reached');throw new ApiError(502,'Database unavailable');}return d;}
 async function youtube(endpoint,params){const operation=endpoint==='search'?'youtube_search':'youtube_video';const limit=Number(endpoint==='search'?env.YOUTUBE_SEARCH_LIMIT||100:env.YOUTUBE_VIDEO_LIMIT||5000);if(!Number.isSafeInteger(limit)||limit<1)throw new ApiError(503,'Quota configuration invalid');if(!await rpc('reserve_api_quota',{p_operation:operation,p_limit:limit}))throw new ApiError(429,'Daily limit reached; try again later');const budget=Number(env.YOUTUBE_DAILY_UNITS||10000);if(!Number.isSafeInteger(budget)||budget<1)throw new ApiError(503,'Quota configuration invalid');if(!await rpc('reserve_youtube_units',{p_units:endpoint==='search'?100:1,p_budget:budget}))throw new ApiError(429,'Daily YouTube quota reached');const target=new URL('https://www.googleapis.com/youtube/v3/'+endpoint);target.search=new URLSearchParams({...params,key:env.YOUTUBE_API_KEY});const r=await fetcher(target,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw new ApiError(r.status===403?429:502,'YouTube unavailable');return r.json();}
 async function details(ids,refused=[]){if(!ids.length)return [];const d=await youtube('videos',{part:'snippet,contentDetails,status,topicDetails',id:ids.join(',')});const out=[];for(const v of d.items||[]){const song=normalizeVideo(v);if(!song){const sec=durationSeconds(v?.contentDetails?.duration);const r=sec>420?reviewSong(v,sec):null;refused.push(r&&!r.ok?r:{reason:'unplayable',message:"That video can't be played here. Try another song."});continue;}const check=reviewSong(v,song.duration_seconds);if(!check.ok){refused.push(check);continue;}out.push(song);}return out;}
 // Songs that aren't allowed: the 3rd within 10 minutes pauses this phone for 3 minutes (kinsmusic.song_strike).
 const strikeKey=async()=>{const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.GUEST_HASH_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);const id=request.headers.get('CF-Connecting-IP')+'|'+(typeof body.guest_id==='string'?body.guest_id.slice(0,64):'');return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode('strike:'+id))),b=>b.toString(16).padStart(2,'0')).join('').slice(0,40);};
 const waitLeft=async(add)=>{try{return Number(await rpc('song_strike',{p_key:await strikeKey(),p_add:add}))||0;}catch{return 0;}};
 const paused=s=>new ApiError(429,`Too many songs that aren't allowed. You can try again in ${Math.max(1,Math.ceil(s/60))} minute${Math.ceil(s/60)>1?'s':''}.`);
 async function refuse(check){const left=await waitLeft(true);if(left>0)throw paused(left);throw new ApiError(422,check.message+' Try a different song.');}
 {const left=await waitLeft(false);if(left>0)throw paused(left);}
 if(search){const q=typeof body.query==='string'?body.query.trim():'';if(!q||q.length>200)throw new ApiError(400,'Enter a song or YouTube link');const id=videoId(q);if(id){const refused=[];const songs=await details([id],refused);if(!songs.length&&refused.length)await refuse(refused[0]);return respond({songs});}if(/^https?:\/\//i.test(q))throw new ApiError(400,'Invalid YouTube link');const d=await youtube('search',{part:'snippet',type:'video',videoCategoryId:'10',videoEmbeddable:'true',videoSyndicated:'true',maxResults:'10',q});const ids=(d.items||[]).map(x=>x.id?.videoId).filter(x=>ID.test(x||''));return respond({songs:await details(ids)});}
 if(body.note!==undefined&&(typeof body.note!=='string'||body.note.length>100))throw new ApiError(400,'Note must be 100 characters or fewer');
 if(!body.priority_id&&!ID.test(body.video_id||''))throw new ApiError(400,'Invalid song');
 const ip=request.headers.get('CF-Connecting-IP');if(!ip)throw new ApiError(403,'Guest verification unavailable');
 if(typeof body.guest_id!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.guest_id))throw new ApiError(400,'Guest identity required');
 let userId=null;const auth=request.headers.get('authorization');
 if(auth){if(!env.SUPABASE_ANON_KEY||!/^Bearer \S+$/.test(auth))throw new ApiError(401,'Sign in again');const verified=await fetcher(new URL('/auth/v1/user',env.SUPABASE_URL),{headers:{apikey:env.SUPABASE_ANON_KEY,authorization:auth},signal:AbortSignal.timeout(8000)});if(!verified.ok)throw new ApiError(401,'Sign in again');userId=(await verified.json()).id;if(!/^[0-9a-f-]{36}$/i.test(userId||''))throw new ApiError(401,'Sign in again');}

 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.GUEST_HASH_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);const hash=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(userId?'account:'+userId:ip+'|'+body.guest_id))),b=>b.toString(16).padStart(2,'0')).join('');
 const device=await deviceHash(env,body.guest_id);
 // Moving up: a $1 hold from Stripe, or today's free one for a signed-in guest. Applied right away, no approval.
 if(body.priority_id){if(!/^[0-9a-f-]{36}$/i.test(body.priority_id))throw new ApiError(400,'Invalid request');
  let undo;
  if(body.priority_session){if(!env.STRIPE_SECRET_KEY)throw new ApiError(503,'Payments not configured');const {session,intentId}=await confirmHold(env,fetcher,body.priority_session,'move_up');if(session.metadata?.request_id!==body.priority_id)throw new ApiError(402,'Payment is for another song');const row=await rpc('extras_mark_held',{p_checkout:session.id,p_intent:intentId});const held=Array.isArray(row)?row[0]:row;undo=async()=>{await stripeApi(env,fetcher,'payment_intents/'+encodeURIComponent(intentId)+'/cancel');if(held?.id)await rpc('extras_settled',{p_id:held.id,p_status:'canceled',p_reason:'not_used'});};}
  else if(userId){let free;try{free=await rpc('extras_use_free',{p_kind:'move_up',p_user:userId,p_device:device,p_request:body.priority_id,p_note:null});}catch(e){if(e instanceof ApiError&&e.status===409)throw new ApiError(402,"Today's free move up is used");throw e;}undo=()=>rpc('extras_settled',{p_id:free,p_status:'canceled',p_reason:'not_used'});}
  else throw new ApiError(402,'Moving up costs $1');
  try{await rpc('guest_promote',{p_slug:match[1],p_request:body.priority_id,p_hash:hash});}catch(e){try{await undo();}catch{}throw e;}
  return respond({ok:true});}
 // Not signed in: the short partner ad must have been shown first.
 if(!userId&&!await checkAdTicket(env,body.guest_id,body.ad_ticket))throw new ApiError(403,'Watch the short ad first');
 if(!body.voice_session&&typeof body.note==='string'&&body.note.trim()&&(!userId||body.voice_paid!=='free'))throw new ApiError(402,'A voice message costs $1');
 // The song is checked before any payment is touched: only real, clean songs of song length.
 const refused=[];const [song]=await details([body.video_id],refused);if(!song){if(refused.length&&refused[0].reason!=='unplayable')await refuse(refused[0]);throw new ApiError(422,'Song unavailable for playback');}
 // A voice message: a $1 hold from Stripe, or today's free one for a signed-in guest.
 let note=null,voiceHold=null,freeVoice=null;
 if(body.voice_session){if(!env.STRIPE_SECRET_KEY)throw new ApiError(503,'Payments not configured');const {session,intentId}=await confirmHold(env,fetcher,body.voice_session,'voice');const row=await rpc('extras_mark_held',{p_checkout:session.id,p_intent:intentId});voiceHold=Array.isArray(row)?row[0]:row;if(!voiceHold?.note)throw new ApiError(402,'Payment not found');note=voiceHold.note;}
 else if(typeof body.note==='string'&&body.note.trim()){if(!userId||body.voice_paid!=='free')throw new ApiError(402,'A voice message costs $1');try{freeVoice=await rpc('extras_use_free',{p_kind:'voice',p_user:userId,p_device:device,p_request:null,p_note:body.note.trim()});}catch(e){if(e instanceof ApiError&&e.status===409)throw new ApiError(402,"Today's free voice message is used");throw e;}note=body.note.trim();}

 let id;try{id=await rpc('submit_noted_song',{p_slug:match[1],p_video_id:song.video_id,p_title:song.title,p_channel:song.channel_title,p_duration:song.duration_seconds,p_thumbnail:song.thumbnail_url,p_guest_hash:hash,p_user:userId,p_note:note});}
 catch(e){try{if(voiceHold?.payment_intent){await stripeApi(env,fetcher,'payment_intents/'+encodeURIComponent(voiceHold.payment_intent)+'/cancel');await rpc('extras_settled',{p_id:voiceHold.id,p_status:'canceled',p_reason:'not_used'});}if(freeVoice)await rpc('extras_settled',{p_id:freeVoice,p_status:'canceled',p_reason:'not_used'});}catch{}throw e;}
 if(voiceHold)await rpc('extras_attach',{p_checkout:voiceHold.checkout_id,p_request:id,p_device:device});
 if(freeVoice)await rpc('extras_link',{p_id:freeVoice,p_request:id});
 // The spoken message is made now, in the background, so it is ready long before the song starts.
 if(note&&ctx?.waitUntil)ctx.waitUntil(warmNoteAudio(env,fetcher,String(id)).catch(()=>null));
 await notifyRequest(env,fetcher,{id,slug:match[1],song,note:typeof body.note==='string'?body.note.trim():''});
 return respond({id},201);
 }catch(e){return respond({error:e instanceof ApiError?e.message:'Music service temporarily unavailable'},e instanceof ApiError?e.status:502);}
}
