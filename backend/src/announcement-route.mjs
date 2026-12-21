import {generateAnnouncementAudio,storeAnnouncementAudio} from './announcement-audio.mjs';
async function rpc(env,fetcher,name,args){
 const key=env.SUPABASE_SERVICE_ROLE_KEY;
 const r=await fetcher(new URL('/rest/v1/rpc/'+name,env.SUPABASE_URL),{method:'POST',headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json','Content-Profile':'kinsmusic'},body:JSON.stringify(args)});
 if(!r.ok)throw Error('Database status '+r.status);
 if(r.status===204)return null;
 const text=await r.text();
 return text?JSON.parse(text):null;
}
export async function announcementRoute(request,env,fetcher,respond){
 const audioMatch=/^\/api\/announcements\/([0-9a-f-]{36})\/audio$/.exec(new URL(request.url).pathname);
 if(audioMatch && request.method==='GET'){
 try{
 const path=await rpc(env,fetcher,'approved_announcement_audio',{p_queue:audioMatch[1]});
 if(!path)return respond({error:'Audio unavailable'},404);
 const key=env.SUPABASE_SERVICE_ROLE_KEY;
 const result=await fetcher(new URL('/storage/v1/object/authenticated/announcement-audio/'+path,env.SUPABASE_URL),{headers:{apikey:key,authorization:'Bearer '+key}});
 if(!result.ok)return respond({error:'Audio unavailable'},502);
 const headers=new Headers(respond({}).headers);headers.set('content-type','audio/mpeg');
 return new Response(result.body,{headers});
 }catch{return respond({error:'Audio unavailable'},502);}
 }
 const match=/^\/api\/sessions\/([a-z0-9-]{3,80})\/announcements\/(preview|submit)$/.exec(new URL(request.url).pathname);
 if(!match)return null;
 if(request.method!=='POST')return respond({error:'Method not allowed'},405);
 if(!env.TURNSTILE_SECRET||!env.AI||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_ADMIN_ID)return respond({error:'Announcements unavailable'},503);
 try{
 const raw=await request.text();
 if(raw.length>4096)return respond({error:'Request too large'},413);
 const b=JSON.parse(raw),slug=match[1];
 if(match[2]==='preview'){
 const message=typeof b.message==='string'?b.message.trim():'';
 if(!message||[...message].length>200||typeof b.token!=='string')return respond({error:'Invalid message'},400);
 const v=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:b.token})});
 const proof=await v.json();
 if(!v.ok||!proof.success||(env.TURNSTILE_HOSTNAME&&!String(env.TURNSTILE_HOSTNAME).split(',').map(h=>h.trim()).includes(proof.hostname)))return respond({error:'Verification failed'},403);
 const id=crypto.randomUUID(), capability=crypto.randomUUID()+crypto.randomUUID();
 const reserved=await rpc(env,fetcher,'create_announcement_preview',{p_slug:slug,p_id:id,p_message:message,p_capability:capability});
 if(!reserved)return respond({error:'Announcements temporarily unavailable'},429);
 const audio=await generateAnnouncementAudio(env.AI,message);
 const path=await storeAnnouncementAudio(env,id,audio,fetcher);
 await rpc(env,fetcher,'complete_announcement_preview',{p_id:id,p_path:path});
 const bytes=new Uint8Array(await audio.arrayBuffer());
 let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
 return respond({id,capability,audio:btoa(binary)},201);
 }
 if(typeof b.id!=='string'||typeof b.capability!=='string')return respond({error:'Invalid submission'},400);
 const item=await rpc(env,fetcher,'submit_announcement_preview',{p_slug:slug,p_id:b.id,p_capability:b.capability});
 if(!item)return respond({error:'Preview unavailable'},404);
 const key=env.SUPABASE_SERVICE_ROLE_KEY;
 const stored=await fetcher(new URL('/storage/v1/object/authenticated/announcement-audio/'+b.id+'.mp3',env.SUPABASE_URL),{headers:{apikey:key,authorization:'Bearer '+key}});
 if(!stored.ok)throw Error('Audio unavailable');
 const form=new FormData();
 form.set('chat_id',env.TELEGRAM_ADMIN_ID);
 form.set('audio',new Blob([await stored.arrayBuffer()],{type:'audio/mpeg'}),'announcement.mp3');
 form.set('caption','Voice announcement \u2014 '+slug+'\n\n'+item.message);
 form.set('reply_markup',JSON.stringify({inline_keyboard:[[{text:'Approve',callback_data:'va:y:'+b.id},{text:'Reject',callback_data:'va:n:'+b.id}]]}));
 const sent=await fetcher('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendAudio',{method:'POST',body:form});
 if(!sent.ok)throw Error('Telegram unavailable');
 return respond({id:b.id,status:'pending'},201);
 }catch(error){
 const message=error instanceof Error?error.message:'';
 const safe=/^(Database status \d{3}|Invalid audio response|Audio storage failed|Empty audio response|Workers AI unavailable|Audio too large|Invalid announcement length|Storage unavailable|Audio unavailable|Telegram unavailable)$/.test(message)?message:'Announcement operation failed';
 return respond({error:safe},502);
 }
}
