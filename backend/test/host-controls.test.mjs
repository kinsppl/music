import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../src/index.mjs';
const env = {SUPABASE_URL:'https://db.example.com', SUPABASE_ANON_KEY:'a', SUPABASE_SERVICE_ROLE_KEY:'s'};
const user = '00000000-0000-0000-0000-0000000000f1';
const post = (path, body, token='Bearer t') => new Request('https://api.example.com'+path, {method:'POST', body:JSON.stringify(body), headers: token ? {authorization:token} : {}});
const fake = (host, calls=[]) => async (url, init) => { const u = String(url); calls.push([u, init?.body]);
  if (u.endsWith('/auth/v1/user')) return new Response(JSON.stringify({id:user}));
  if (u.endsWith('/rpc/is_host')) return new Response(JSON.stringify(host));
  if (/\/rpc\/host_/.test(u)) return host ? new Response('true') : new Response(JSON.stringify({code:'42501', message:'host required'}), {status:403});
  throw Error('unexpected '+u); };
test('host check needs a sign-in', async () => { const r = await createWorker(fake(true)).fetch(post('/api/host/me', {}, null), env); assert.equal(r.status, 401); });
test('host check says yes for a host and no for a guest', async () => {
  assert.equal((await (await createWorker(fake(true)).fetch(post('/api/host/me', {}), env)).json()).host, true);
  assert.equal((await (await createWorker(fake(false)).fetch(post('/api/host/me', {}), env)).json()).host, false);
});
test('a host can skip and jump; the position goes to the database', async () => {
  const calls = [];
  const w = createWorker(fake(true, calls));
  assert.equal((await w.fetch(post('/api/host/rooms/mel-lastman-square/control', {action:'skip'}), env)).status, 200);
  assert.equal((await w.fetch(post('/api/host/rooms/mel-lastman-square/control', {action:'seek', position:280.4}), env)).status, 200);
  assert.deepEqual(JSON.parse(calls.find(c => c[0].endsWith('/rpc/host_seek'))[1]), {p_user:user, p_slug:'mel-lastman-square', p_position:280});
});
test('a guest is refused', async () => {
  const r = await createWorker(fake(false)).fetch(post('/api/host/rooms/mel-lastman-square/control', {action:'skip'}), env);
  assert.equal(r.status, 403);
});
test('bad host actions are refused', async () => {
  const r = await createWorker(fake(true)).fetch(post('/api/host/rooms/mel-lastman-square/control', {action:'seek', position:-5}), env);
  assert.equal(r.status, 400);
});
