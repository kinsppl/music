import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../src/index.mjs';
const env = {TURNSTILE_SECRET:'s',TELEGRAM_BOT_TOKEN:'t',TELEGRAM_ADMIN_ID:'1',ALLOWED_ORIGINS:'https://kinsppl.github.io'};
const post = (body, origin='https://kinsppl.github.io') => new Request('https://api.example.com/api/cape/email',{method:'POST',headers:{origin},body:JSON.stringify(body)});
const yes = calls => async (url, init) => { calls.push([String(url), init]); return new Response(JSON.stringify({success:true, ok:true})); };
test('cape email reaches the admin on Telegram', async () => {
  const calls = [], r = await createWorker(yes(calls)).fetch(post({email:' Me@Test.ca ',from:'map',token:'x'}), env);
  assert.equal(r.status, 201); assert.equal(r.headers.get('access-control-allow-origin'), 'https://kinsppl.github.io');
  const body = JSON.parse(calls[1][1].body); assert.equal(body.chat_id, '1'); assert.match(body.text, /me@test\.ca/); assert.match(body.text, /the map/);
});
test('cape email rejects a bad address, before any network call', async () => {
  for (const email of ['nope','a@b','a b@c.ca','x'.repeat(260)+'@a.ca',5,undefined]) { const r = await createWorker(async () => { throw Error('no network'); }).fetch(post({email,token:'x'}), env); assert.equal(r.status, 400); }
});
test('cape email rejects a failed spam check', async () => {
  const calls = []; const r = await createWorker(async (u) => { calls.push(u); return new Response(JSON.stringify({success:false})); }).fetch(post({email:'a@b.ca',token:'x'}), env);
  assert.equal(r.status, 403); assert.equal(calls.length, 1);
});
test('cape email never says saved when Telegram fails', async () => {
  const r = await createWorker(async u => String(u).includes('telegram') ? new Response('{}',{status:500}) : new Response(JSON.stringify({success:true}))).fetch(post({email:'a@b.ca',token:'x'}), env);
  assert.equal(r.status, 502);
});
test('cape email refuses other websites and missing settings', async () => {
  assert.equal((await createWorker().fetch(post({email:'a@b.ca',token:'x'},'https://evil.example'), env)).status, 403);
  assert.equal((await createWorker().fetch(post({email:'a@b.ca',token:'x'}), {ALLOWED_ORIGINS:env.ALLOWED_ORIGINS})).status, 503);
});
test('the Bluejesus bot sends it, and the Kinsmusic bot does if that fails', async () => {
  for (const [ok, want] of [[true,['cape']],[false,['cape','t']]]) {
    const bots = []; const r = await createWorker(async (u, i) => { const b = /bot(\w+)\/sendMessage/.exec(String(u))?.[1]; if (!b) return new Response(JSON.stringify({success:true})); bots.push(b); assert.equal(JSON.parse(i.body).chat_id, '1'); return new Response('{}',{status:b === 'cape' && !ok ? 403 : 200}); }).fetch(post({email:'a@b.ca',token:'x'}), {...env,CAPE_BOT_TOKEN:'cape'});
    assert.equal(r.status, 201); assert.deepEqual(bots, want);
  }
});
