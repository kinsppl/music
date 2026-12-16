// Every new song request is sent to the admin on Telegram with a Remove button.
// Pressing Remove takes a waiting song off the queue; every phone updates live.
const tg=(env,fetcher,method,body)=>fetcher('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
const clock=s=>Number.isFinite(s)&&s>0?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'';

export async function notifyRequest(env,fetcher,{id,slug,song,note}){
 if(!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_ADMIN_ID||!id)return false;
 const lines=['🎵 New song request',song.title,[song.channel_title,clock(song.duration_seconds)].filter(Boolean).join(' · '),'Room: '+slug];
 if(note)lines.push('Note: '+String(note).slice(0,300));
 try{const r=await tg(env,fetcher,'sendMessage',{chat_id:env.TELEGRAM_ADMIN_ID,text:lines.filter(Boolean).join('\n').slice(0,3900),reply_markup:{inline_keyboard:[[{text:'🗑 Remove',callback_data:'sr:'+id}]]}});return r.ok;}catch{return false;}
}

export async function removeFromButton(env,fetcher,cb,rpc){
 const m=/^sr:([0-9a-f-]{36})$/i.exec(cb.data||'');
 if(!m)return null;
 let text;
 try{
  const u=new URL('/rest/v1/song_requests',env.SUPABASE_URL);
  u.search=new URLSearchParams({select:'title,status,sessions(slug)',id:'eq.'+m[1],limit:'1'}).toString();
  const r=await fetcher(u,{headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'Accept-Profile':'kinsmusic'}});
  const row=r.ok?(await r.json())[0]:null;
  if(!row)text='Song not found';
  else if(row.status!=='queued')text=row.status==='playing'?'Already playing, it will finish as normal':'Already '+row.status;
  else{await rpc(env,fetcher,'admin_queue',{p_actor:String(cb.from.id),p_slug:row.sessions?.slug,p_action:'remove',p_request:m[1]});text='Removed';}
 }catch{text='Remove failed, try again';}
 await tg(env,fetcher,'answerCallbackQuery',{callback_query_id:cb.id,text});
 if(text==='Removed'||text.startsWith('Already')||text==='Song not found'){
  const label=text==='Removed'?'🗑 Removed':'ℹ️ '+text;
  await tg(env,fetcher,'editMessageReplyMarkup',{chat_id:cb.message.chat.id,message_id:cb.message.message_id,reply_markup:{inline_keyboard:[[{text:label,callback_data:'done'}]]}});
 }
 return text;
}

// The host's pinned keyboard in Telegram: pause or resume the music for the whole room.
export const PAUSE_TEXT='⏸ Pause music', RESUME_TEXT='▶️ Resume music';
export const HOST_KEYBOARD={keyboard:[[{text:PAUSE_TEXT},{text:RESUME_TEXT}]],resize_keyboard:true,is_persistent:true};
export async function pauseFromText(env,fetcher,text,actor,rpc){
 const t=String(text||'').trim(),button=t===PAUSE_TEXT||t===RESUME_TEXT;
 const [cmd,word]=t.split(/\s+/),slug=button?null:word;
 const pause=t===PAUSE_TEXT||cmd==='/pausemusic'?true:t===RESUME_TEXT||cmd==='/resumemusic'||cmd==='/play'?false:null;
 if(pause===null)return null;
 if(slug&&!/^[a-z0-9-]{3,80}$/.test(slug))return 'Room name not valid';
 try{
  const r=await rpc(env,fetcher,'room_pause',{p_actor:actor,p_slug:slug||null,p_pause:pause});
  const at=r.title?' at '+clock(r.position||0)+' of '+r.title:'';
  return pause?'⏸ Music paused for everyone'+at+'. The queue is frozen.':'▶️ Music playing again for everyone'+at+'.';
 }catch{return 'Pause or resume failed. Check that a room is open. If more than one room is open, send /pausemusic room-name or /resumemusic room-name.';}
}
