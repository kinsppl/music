import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../src/index.mjs';
import {adTicket,checkAdTicket,confirmHold,settleExtras,AD_SECONDS} from '../src/extras.mjs';

const GUEST='11111111-2222-4333-8444-555555555555';
const REQ='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const env={SUPABASE_URL:'https://db.example.com',SUPABASE_SERVICE_ROLE_KEY:'srv',SUPABASE_ANON_KEY:'anon',YOUTUBE_API_KEY:'yt',TURNSTILE_SECRET:'ts',GUEST_HASH_SECRET:'guest-secret',STRIPE_SECRET_KEY:'sk_test',ALLOWED_ORIGINS:'https://kinsppl.github.io',YOUTUBE_DAILY_UNITS:'10000'};
const json=(d,status=200)=>new Response(d===undefined?'':JSON.stringify(d),{status,headers:{'content-type':'application/json'}});

/** A fake internet: Turnstile, YouTube, the database and Stripe. Records every call. */
function fake({rpc={},stripe={}}={}){
  const calls=[];
  const fetcher=async(input,init={})=>{
    const url=String(input);calls.push({url,init});
    if(url.includes('turnstile'))return json({success:true});
    if(url.includes('/rpc/reserve_'))return json(true);
    if(url.includes('googleapis.com/youtube/v3/videos'))return json({items:[{id:'abcdefghijk',status:{embeddable:true,privacyStatus:'public'},snippet:{title:'Song',channelTitle:'Artist',liveBroadcastContent:'none'},contentDetails:{duration:'PT3M'}}]});
    const m=/\/rpc\/([a-z_]+)$/.exec(url);
    if(m){const h=rpc[m[1]];if(!h)return json({code:'XX'},500);const out=await h(JSON.parse(init.body||'{}'));return out instanceof Response?out:json(out);}
    if(url.startsWith('https://api.stripe.com/v1/')){const key=(init.method||'GET')+' '+url.slice(26).split('?')[0];const h=stripe[key];if(!h)return json({error:{message:'no route '+key}},404);return json(await h(init));}
    if(url.includes('/auth/v1/user'))return json({id:'99999999-8888-4777-8666-555555555555'});
    return json({},404);
  };
  return {fetcher,calls};
}
const post=(path,body,headers={})=>new Request('https://music.example.com'+path,{method:'POST',body:JSON.stringify(body),headers:{'CF-Connecting-IP':'203.0.113.7',...headers}});

test('ad ticket only works after the ad has shown for AD_SECONDS, and only for the same phone',async()=>{
  const now=Date.now();const t=await adTicket(env,GUEST,now);
  assert.equal(await checkAdTicket(env,GUEST,t,now+1000),false);
  assert.equal(await checkAdTicket(env,GUEST,t,now+AD_SECONDS*1000),true);
  assert.equal(await checkAdTicket(env,'22222222-2222-4333-8444-555555555555',t,now+AD_SECONDS*1000),false);
  assert.equal(await checkAdTicket(env,GUEST,t,now+11*60*1000),false);
});

test('a guest who is not signed in cannot add a song without the ad',async()=>{
  const {fetcher}=fake();
  const r=await createWorker(fetcher).fetch(post('/api/sessions/test-open/requests',{token:'t',guest_id:GUEST,video_id:'abcdefghijk'}),env);
  assert.equal(r.status,403);assert.match((await r.json()).error,/ad/);
});

test('a voice message is free for everyone, with no payment and no extras record',async()=>{
  const {fetcher,calls}=fake();const ticket=await adTicket(env,GUEST,Date.now()-6000);
  const r=await createWorker(fetcher).fetch(post('/api/sessions/test-open/requests',{token:'t',guest_id:GUEST,video_id:'abcdefghijk',note:'Hi mom',ad_ticket:ticket}),env);
  assert.notEqual(r.status,402);
  assert.ok(!calls.some(c=>String(c.url||c).includes('extras_')),'no extras call for a voice message');
});

test('the old voice checkout is gone',async()=>{
  const {fetcher}=fake();
  const r=await createWorker(fetcher).fetch(post('/api/voice/checkout',{guest_id:GUEST,note:'Hi',return_url:'https://kinsppl.github.io/music/'}),env);
  assert.notEqual(r.status,200);
});

test('moving up without payment or a free one is refused',async()=>{
  const {fetcher}=fake();
  const r=await createWorker(fetcher).fetch(post('/api/sessions/test-open/requests',{token:'t',guest_id:GUEST,priority_id:REQ}),env);
  assert.equal(r.status,402);assert.match((await r.json()).error,/\$1/);
});

test('a paid move up for another song is refused, and nothing moves',async()=>{
  const {fetcher,calls}=fake({stripe:{'GET checkout/sessions/cs_test_abcdefgh':()=>({id:'cs_test_abcdefgh',status:'complete',metadata:{kind:'move_up',request_id:'ffffffff-bbbb-4ccc-8ddd-eeeeeeeeeeee'},payment_intent:{id:'pi_1',status:'requires_capture',amount:100}})}});
  const r=await createWorker(fetcher).fetch(post('/api/sessions/test-open/requests',{token:'t',guest_id:GUEST,priority_id:REQ,priority_session:'cs_test_abcdefgh'}),env);
  assert.equal(r.status,402);assert.ok(!calls.some(c=>c.url.endsWith('/rpc/guest_promote')));
});

test('a paid move up is checked with Stripe, then the song moves up right away',async()=>{
  const {fetcher,calls}=fake({rpc:{extras_mark_held:()=>[{id:'e1',note:null}],guest_promote:()=>true},stripe:{'GET checkout/sessions/cs_test_abcdefgh':()=>({id:'cs_test_abcdefgh',status:'complete',metadata:{kind:'move_up',request_id:REQ},payment_intent:{id:'pi_1',status:'requires_capture',amount:100}})}});
  const r=await createWorker(fetcher).fetch(post('/api/sessions/test-open/requests',{token:'t',guest_id:GUEST,priority_id:REQ,priority_session:'cs_test_abcdefgh'}),env);
  assert.equal(r.status,200);assert.ok(calls.some(c=>c.url.endsWith('/rpc/guest_promote')));
  assert.ok(!calls.some(c=>c.url.includes('/capture')),'no money is taken at move up time');
});

test('if the move up cannot be applied, the $1 hold is dropped at once',async()=>{
  const {fetcher,calls}=fake({rpc:{extras_mark_held:()=>[{id:'e1'}],guest_promote:()=>json({code:'P0001'},400),extras_settled:()=>undefined},stripe:{'GET checkout/sessions/cs_test_abcdefgh':()=>({id:'cs_test_abcdefgh',status:'complete',metadata:{kind:'move_up',request_id:REQ},payment_intent:{id:'pi_1',status:'requires_capture',amount:100}}),'POST payment_intents/pi_1/cancel':()=>({status:'canceled'})}});
  const r=await createWorker(fetcher).fetch(post('/api/sessions/test-open/requests',{token:'t',guest_id:GUEST,priority_id:REQ,priority_session:'cs_test_abcdefgh'}),env);
  assert.equal(r.status,409);assert.ok(calls.some(c=>c.url.endsWith('payment_intents/pi_1/cancel')));
});

test('a signed-in guest gets one free move up a day',async()=>{
  const {fetcher}=fake({rpc:{extras_use_free:()=>json({code:'23505'},409)}});
  const r=await createWorker(fetcher).fetch(post('/api/sessions/test-open/requests',{token:'t',guest_id:GUEST,priority_id:REQ},{authorization:'Bearer user'}),env);
  assert.equal(r.status,402);assert.match((await r.json()).error,/free move up/);
});

test('Stripe hold must really be on hold for $1',async()=>{
  const {fetcher}=fake({stripe:{'GET checkout/sessions/cs_test_abcdefgh':()=>({id:'cs_test_abcdefgh',status:'complete',metadata:{kind:'voice'},payment_intent:{id:'pi_1',status:'succeeded',amount:100}})}});
  await assert.rejects(()=>confirmHold(env,fetcher,'cs_test_abcdefgh','voice'),/Payment not completed/);
});

test('the Stripe page only returns to your own site',async()=>{
  const {fetcher}=fake();
  const r=await createWorker(fetcher).fetch(post('/api/priority/checkout',{guest_id:GUEST,priority_id:REQ,return_url:'https://evil.example/'}),env);
  assert.equal(r.status,400);
});

test('settling takes holds that happened and drops the rest',async()=>{
  const settled=[];
  const {fetcher,calls}=fake({rpc:{extras_abandon_stale:()=>undefined,extras_due:()=>[
    {id:'a',kind:'move_up',method:'paid',payment_intent:'pi_a',action:'capture',reason:'x'},
    {id:'b',kind:'voice',method:'paid',payment_intent:'pi_b',action:'cancel',reason:'not_approved'},
    {id:'c',kind:'voice',method:'free',payment_intent:null,action:'cancel',reason:'removed'}],
    extras_settled:b=>{settled.push(b.p_id+':'+b.p_status);}},
    stripe:{'POST payment_intents/pi_a/capture':()=>({status:'succeeded'}),'POST payment_intents/pi_b/cancel':()=>({status:'canceled'})}});
  assert.equal(await settleExtras(env,fetcher),3);
  assert.deepEqual(settled,['a:captured','b:canceled','c:canceled']);
  assert.ok(calls.some(c=>c.url.endsWith('pi_a/capture'))&&calls.some(c=>c.url.endsWith('pi_b/cancel')));
});

test('a voice message can be added later to your own waiting song, and goes for review',async()=>{
  const {fetcher,calls}=fake({rpc:{add_late_note:()=> 'Song'}});
  const r=await createWorker(fetcher).fetch(post('/api/sessions/test-open/requests/'+REQ+'/note',{token:'t',guest_id:GUEST,note:'Happy birthday'}),env);
  assert.equal(r.status,200);
  const call=calls.find(c=>c.url.endsWith('/rpc/add_late_note'));assert.ok(call);
  assert.equal(JSON.parse(call.init.body).p_note,'Happy birthday');
});

test('a late voice message for a song that is not yours (or not waiting) is refused',async()=>{
  const {fetcher}=fake({rpc:{add_late_note:()=>null}});
  const r=await createWorker(fetcher).fetch(post('/api/sessions/test-open/requests/'+REQ+'/note',{token:'t',guest_id:GUEST,note:'Hi'}),env);
  assert.equal(r.status,409);
});

test('a robot cannot open the $1 page, a person can',async()=>{
  const body={guest_id:GUEST,priority_id:REQ,return_url:'https://example.com/'};
  const site={...env,ALLOWED_ORIGINS:'https://example.com'};
  let opened=0,good=false;
  const fetcher=async(u)=>{const s=String(u);
    if(s.includes('siteverify'))return Response.json({success:good});
    if(s.includes('checkout/sessions')){opened++;return Response.json({id:'cs_test_abcdefgh',url:'https://stripe.example/'});}
    return Response.json(null);};
  const ask=b=>createWorker(fetcher).fetch(post('/api/priority/checkout',b,{origin:'https://example.com'}),site);
  assert.equal((await ask(body)).status,403);
  assert.equal((await ask({...body,token:'bad'})).status,403);
  assert.equal(opened,0);
  good=true;
  assert.equal((await ask({...body,token:'good'})).status,200);
  assert.equal(opened,1);
});
