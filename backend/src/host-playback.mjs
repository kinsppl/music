const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const actions=new Set(['claim','heartbeat','advance','playing','paused','blocked','release']);
export async function playbackRoute(request,env,fetcher,respond){
 const match=/^\/api\/host\/sessions\/([^/]+)\/playback$/.exec(new URL(request.url).pathname);
 if(!match)return null;
 if(request.method!=='POST')return respond({error:'Method not allowed'},405);
 if(!UUID.test(match[1]))return respond({error:'Invalid session'},400);
 const token=request.headers.get('Authorization');
 if(!token||!/^Bearer \S+$/.test(token))return respond({error:'Sign in required'},401);
 if(!env.SUPABASE_URL||!env.SUPABASE_ANON_KEY||!env.SUPABASE_SERVICE_ROLE_KEY)return respond({error:'Playback not configured'},503);
 try{
  const raw=await request.text();if(raw.length>4096)return respond({error:'Request too large'},413);
  let b;try{b=JSON.parse(raw)}catch{return respond({error:'Invalid request'},400)}
  if(!b||!UUID.test(b.controller_id||'')||!actions.has(b.action))return respond({error:'Invalid playback command'},400);
  if(['advance','playing','paused','blocked'].includes(b.action)&&(!Number.isSafeInteger(b.revision)||b.revision<0||!(b.finished_id===null||UUID.test(b.finished_id||''))))return respond({error:'Invalid playback event'},400);
  if(b.outcome!==undefined&&!['played','skipped','failed'].includes(b.outcome))return respond({error:'Invalid outcome'},400);
  const user=await fetcher(new URL('/auth/v1/user',env.SUPABASE_URL),{headers:{apikey:env.SUPABASE_ANON_KEY,authorization:token},signal:AbortSignal.timeout(8000)});
  if(!user.ok)return respond({error:'Sign in required'},401);
  const {id}=await user.json();if(!UUID.test(id||''))return respond({error:'Sign in required'},401);
  const r=await fetcher(new URL('/rest/v1/rpc/host_playback',env.SUPABASE_URL),{method:'POST',headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'content-type':'application/json','Content-Profile':'kinsmusic'},body:JSON.stringify({p_user:id,p_session:match[1],p_controller:b.controller_id,p_action:b.action,p_revision:b.revision??null,p_finished:b.finished_id??null,p_outcome:b.outcome??'played'}),signal:AbortSignal.timeout(8000)});
  const d=await r.json();
  if(!r.ok)return respond({error:d.code==='42501'?'Host access required':d.code==='P0001'?'Playback conflict; refresh state':'Playback unavailable'},d.code==='42501'?403:d.code==='P0001'?409:502);
  return respond({playback:d});
 }catch{return respond({error:'Playback temporarily unavailable'},502);}
}
