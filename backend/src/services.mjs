import {rpc as extrasRpc,settleExtras} from './extras.mjs';
import {removeFromButton,pauseFromText,HOST_KEYBOARD} from './telegram-requests.mjs';
const enc=new TextEncoder();
async function equal(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(a))),y=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(b)));let d=0;for(let i=0;i<x.length;i++)d|=x[i]^y[i];return d===0;}
async function rpc(env,fetcher,name,args){const r=await fetcher(new URL('/rest/v1/rpc/'+name,env.SUPABASE_URL),{method:'POST',headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'content-type':'application/json','Content-Profile':'kinsmusic'},body:JSON.stringify(args)});if(!r.ok)throw Error('Database operation failed');return r.json();}
export async function serviceRoute(request,env,fetcher,respond){
 const path=new URL(request.url).pathname;
 if(!['/api/telegram/webhook','/api/donations/checkout','/api/stripe/webhook','/api/advertising/submit'].includes(path))return null;
 if(request.method!=='POST')return respond({error:'Method not allowed'},405);
 try{
 if(path==='/api/advertising/submit'){
 if(!env.TURNSTILE_SECRET||!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY)return respond({error:'Not configured'},503);
 if(Number(request.headers.get('content-length'))>2200000)return respond({error:'File too large'},413);
 const form=await request.formData(),file=form.get('banner'),name=String(form.get('name')||'').trim(),email=String(form.get('email')||'').trim(),destination=String(form.get('destination')||'').trim();
 if(!name||name.length>120||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||destination.length>2048||!(file instanceof File)||file.size>2000000||file.size<12)return respond({error:'Invalid submission'},400);
 let u;try{u=new URL(destination);}catch{return respond({error:'Invalid website'},400);}if(u.protocol!=='https:'||u.username||u.password)return respond({error:'HTTPS website required'},400);
 const bytes=new Uint8Array(await file.arrayBuffer());const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10;const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;const webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';const ext=png?'png':jpg?'jpg':webp?'webp':null;if(!ext)return respond({error:'PNG, JPEG or WebP required'},400);
 const v=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:String(form.get('token')||'')})});const proof=await v.json();if(!v.ok||!proof.success||(env.TURNSTILE_HOSTNAME&&proof.hostname!==env.TURNSTILE_HOSTNAME))return respond({error:'Verification failed'},403);
 const path=crypto.randomUUID()+'.'+ext;const storage=new URL('/storage/v1/object/advertising/'+path,env.SUPABASE_URL);const uploaded=await fetcher(storage,{method:'POST',headers:{authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,apikey:env.SUPABASE_SERVICE_ROLE_KEY,'content-type':ext==='jpg'?'image/jpeg':'image/'+ext},body:bytes});if(!uploaded.ok)throw Error('Upload failed');
 const id=await rpc(env,fetcher,'submit_campaign',{p_name:name,p_email:email,p_destination:u.href,p_banner:path});return respond({id},201);
 }
 const raw=await request.text();if(raw.length>65536)return respond({error:'Request too large'},413);
 if(path==='/api/telegram/webhook'){
 if(!env.TELEGRAM_WEBHOOK_SECRET||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_ADMIN_ID)return respond({error:'Not configured'},503);
 if(!await equal(request.headers.get('x-telegram-bot-api-secret-token'),env.TELEGRAM_WEBHOOK_SECRET))return respond({error:'Unauthorized'},403);
 const update=JSON.parse(raw),m=update.message;
 const cb=update.callback_query;
 if(cb){
 if(String(cb.from?.id)!==env.TELEGRAM_ADMIN_ID||cb.message?.chat?.type!=='private')return respond({ok:true});
 if(cb.data==='done'){await fetcher('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/answerCallbackQuery',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({callback_query_id:cb.id})});return respond({ok:true});}
 if(await removeFromButton(env,fetcher,cb,rpc)!==null)return respond({ok:true});
 const match=/^va:([yn]):([0-9a-f-]{36})$/i.exec(cb.data||'');
 if(!match)return respond({ok:true});
 let msg;
 try{await rpc(env,fetcher,'review_voice_announcement',{p_id:match[2],p_approve:match[1]==='y'});msg=match[1]==='y'?'Approved and queued':'Rejected';}catch{msg='Review failed or already completed';}
 const answer=await fetcher('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/answerCallbackQuery',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({callback_query_id:cb.id,text:msg})});
 if(!answer.ok)throw Error('Telegram unavailable');
 if(msg==='Approved and queued'||msg==='Rejected')await fetcher('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/editMessageReplyMarkup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:cb.message.chat.id,message_id:cb.message.message_id,reply_markup:{inline_keyboard:[]}})});
 return respond({ok:true});
 }
 if(!m||String(m.from?.id)!==env.TELEGRAM_ADMIN_ID||m.chat?.type!=='private')return respond({ok:true});
 const [cmd,slug,...venue]=String(m.text||'').trim().split(/\s+/);
 const action={'/open':'open','/close':'close','/pause':'pause_requests','/resume':'resume_requests','/status':'status'}[cmd];
 let msg='Use the buttons below to pause or resume the music for everyone. Commands: /pausemusic, /resumemusic, /open session venue, /close session, /pause session, /resume session, /status session, /queue session, /skip session, /remove session request-id, /promote session request-id, /approve campaign-id cents, /publish campaign-id days';
 if(cmd==='/notes'&&/^[a-z0-9-]{3,80}$/.test(slug||'')){try{const rows=await rpc(env,fetcher,'pending_song_notes',{p_slug:slug});msg=rows.map(x=>x.id+' '+x.title.slice(0,60)+' — '+x.note).join('\n').slice(0,3900)||'No pending notes';}catch{msg='Note review unavailable';}}
 if(['/allow-note','/deny-note'].includes(cmd)&&/^[0-9a-f-]{36}$/i.test(slug||'')){try{const ok=await rpc(env,fetcher,'review_song_note',{p_request:slug,p_approve:cmd==='/allow-note'});msg=ok?'Note updated':'Note not found';if(ok&&cmd==='/deny-note'){await extrasRpc(env,fetcher,'extras_reject_voice',{p_request:slug});await settleExtras(env,fetcher);msg+='. Any $1 hold was dropped.';}}catch{msg='Note review failed';}}
 const paused=await pauseFromText(env,fetcher,m.text,String(m.from.id),rpc);if(paused!==null)msg=paused;
 const queueAction={'/queue':'queue','/skip':'skip','/remove':'remove','/promote':'promote'}[cmd];
 if(queueAction&&/^[a-z0-9-]{3,80}$/.test(slug||'')){try{const rows=await rpc(env,fetcher,'admin_queue',{p_actor:String(m.from.id),p_slug:slug,p_action:queueAction,p_request:venue[0]||null});msg=rows.map(x=>x.status+' '+x.title.slice(0,100)+' '+x.id).join('\n')||'Queue empty';if(['remove','skip'].includes(queueAction))try{await settleExtras(env,fetcher);}catch{}}catch{msg='Queue command failed.';}}
 if(cmd==='/approve'&&/^[0-9a-f-]{36}$/i.test(slug||'')&&/^\d+$/.test(venue[0]||'')&&env.STRIPE_SECRET_KEY&&env.PUBLIC_SITE_URL){try{const a=await rpc(env,fetcher,'approve_campaign',{p_id:slug,p_amount:Number(venue[0])});const p=new URLSearchParams({mode:'payment',success_url:env.PUBLIC_SITE_URL,cancel_url:env.PUBLIC_SITE_URL,customer_email:a.email,'line_items[0][price_data][currency]':'cad','line_items[0][price_data][product_data][name]':'Kinsmusic advertising','line_items[0][price_data][unit_amount]':String(a.amount_cents),'line_items[0][quantity]':'1','metadata[kind]':'advertising','metadata[campaign_id]':slug});const r=await fetcher('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{authorization:'Bearer '+env.STRIPE_SECRET_KEY,'idempotency-key':'campaign-'+slug},body:p});const d=await r.json();if(!r.ok||!d.url)throw Error('Checkout unavailable');msg='Approved. Send this checkout link to '+a.email+': '+d.url;}catch{msg='Approval or checkout failed.';}}
 if(cmd==='/publish'&&/^[0-9a-f-]{36}$/i.test(slug||'')&&/^\d+$/.test(venue[0]||'')){try{await rpc(env,fetcher,'publish_campaign',{p_id:slug,p_days:Number(venue[0]),p_storage_base:env.SUPABASE_URL+'/storage/v1/object/public/advertising'});msg='Published campaign '+slug;}catch{msg='Publication failed; paid campaign required.';}}
 if(action&&/^[a-z0-9-]{3,80}$/.test(slug||'')){try{msg=JSON.stringify(await rpc(env,fetcher,'telegram_admin',{p_actor:String(m.from.id),p_action:action,p_slug:slug,p_value:venue.join(' ')||null}));}catch{msg='Command failed. Check session and configuration.';}}
 const sent=await fetcher('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendMessage',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:m.chat.id,text:msg,reply_markup:HOST_KEYBOARD})});if(!sent.ok)throw Error('Telegram unavailable');return respond({ok:true});
 }
 if(path==='/api/donations/checkout'){
 if(!env.STRIPE_SECRET_KEY||!env.PUBLIC_SITE_URL||!env.TURNSTILE_SECRET)return respond({error:'Not configured'},503);
 const b=JSON.parse(raw);if(!Number.isSafeInteger(b.amount_cents)||b.amount_cents<100||b.amount_cents>100000||typeof b.token!=='string')return respond({error:'Invalid donation'},400);
 const v=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:b.token})});const proof=await v.json();if(!v.ok||!proof.success||(env.TURNSTILE_HOSTNAME&&proof.hostname!==env.TURNSTILE_HOSTNAME))return respond({error:'Verification failed'},403);
 const p=new URLSearchParams({mode:'payment',success_url:env.PUBLIC_SITE_URL,cancel_url:env.PUBLIC_SITE_URL,'line_items[0][price_data][currency]':'cad','line_items[0][price_data][product_data][name]':'Kinsmusic voluntary support','line_items[0][price_data][unit_amount]':String(b.amount_cents),'line_items[0][quantity]':'1','metadata[kind]':'donation'});
 const r=await fetcher('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{authorization:'Bearer '+env.STRIPE_SECRET_KEY},body:p});const d=await r.json();if(!r.ok||!d.url)throw Error('Checkout unavailable');return respond({url:d.url});
 }
 if(!env.STRIPE_WEBHOOK_SECRET)return respond({error:'Not configured'},503);
 const sig=request.headers.get('stripe-signature')||'',parts=sig.split(',').map(s=>s.split('=')),ts=parts.find(x=>x[0]==='t')?.[1];if(!ts||!/^\d+$/.test(ts)||Math.abs(Date.now()/1000-Number(ts))>300)return respond({error:'Invalid signature'},400);
 const key=await crypto.subtle.importKey('raw',enc.encode(env.STRIPE_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);const expected=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(ts+'.'+raw))),b=>b.toString(16).padStart(2,'0')).join('');let verified=false;for(const [k,v] of parts)if(k==='v1'&&await equal(v,expected))verified=true;if(!verified)return respond({error:'Invalid signature'},400);
 const event=JSON.parse(raw),s=event.data?.object;
 if(['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)&&s?.payment_status==='paid'&&s.metadata?.kind==='donation')await rpc(env,fetcher,'record_donation',{p_checkout:s.id,p_intent:s.payment_intent,p_amount:s.amount_total,p_currency:s.currency,p_event:event.id});
 if(['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)&&s?.payment_status==='paid'&&s.metadata?.kind==='advertising')await rpc(env,fetcher,'record_campaign_payment',{p_campaign:s.metadata.campaign_id,p_checkout:s.id,p_intent:s.payment_intent,p_amount:s.amount_total,p_currency:s.currency,p_event:event.id});
 // A $1 hold for a voice message or a move up: on hold, not yet taken (taken when the song plays).
 if(event.type==='checkout.session.completed'&&['voice','move_up'].includes(s?.metadata?.kind)&&typeof s.payment_intent==='string')await extrasRpc(env,fetcher,'extras_mark_held',{p_checkout:s.id,p_intent:s.payment_intent});
 return respond({received:true});
 }catch{return respond({error:'Service operation failed'},502);}
}
