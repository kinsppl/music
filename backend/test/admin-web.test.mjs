import test from 'node:test'; import assert from 'node:assert/strict';
import {adminWebRoute} from '../src/admin-web.mjs';
const env = {ADMIN_PASSWORD: 'secret-pass', SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'k'};
const respond = (b, s = 200) => new Response(JSON.stringify(b), {status: s});
const req = body => new Request('https://w/api/admin/action', {method: 'POST', headers: {'cf-connecting-ip': '1.2.3.4'}, body: JSON.stringify(body)});
const RID = '11111111-2222-3333-4444-555555555555';
function fake({blocked = false} = {}) {
  const calls = [];
  const f = async (u, o) => { const name = String(u).split('/rpc/')[1]; const args = o?.body ? JSON.parse(o.body) : null; calls.push([name, args]);
    if (name === 'admin_password_check') return new Response(JSON.stringify(!blocked));
    if (name === 'admin_archive_default') return new Response(JSON.stringify({id: args.p_id, title: 'X', archived: args.p_archive}));
    return new Response('[]'); };
  return {f, calls};
}
test('wrong password is refused and counted', async () => {
  const {f, calls} = fake();
  const r = await adminWebRoute(req({password: 'nope', action: 'remove', id: RID, slug: 'mel-lastman-square'}), env, f, respond);
  assert.equal(r.status, 401);
  assert.ok(calls.some(([n, a]) => n === 'admin_password_check' && a.p_failed === true));
  assert.ok(!calls.some(([n]) => n === 'admin_queue'));
});
test('right password removes a guest request', async () => {
  const {f, calls} = fake();
  const r = await adminWebRoute(req({password: 'secret-pass', action: 'remove', id: RID, slug: 'mel-lastman-square'}), env, f, respond);
  assert.equal(r.status, 200);
  assert.deepEqual(calls.find(([n]) => n === 'admin_queue')[1], {p_actor: 'website', p_slug: 'mel-lastman-square', p_action: 'remove', p_request: RID});
});
test('auto songs are archived and restored, never deleted', async () => {
  for (const [action, flag] of [['archive', true], ['restore', false]]) {
    const {f, calls} = fake();
    const r = await adminWebRoute(req({password: 'secret-pass', action, id: 'default-7'}), env, f, respond);
    assert.equal(r.status, 200);
    assert.deepEqual(calls.find(([n]) => n === 'admin_archive_default')[1], {p_id: 7, p_archive: flag});
  }
});
test('after too many wrong tries, even the right password waits', async () => {
  const {f, calls} = fake({blocked: true});
  const r = await adminWebRoute(req({password: 'secret-pass', action: 'archive', id: 'default-7'}), env, f, respond);
  assert.equal(r.status, 429);
  assert.ok(!calls.some(([n]) => n === 'admin_archive_default'));
});
test('no password set up yet', async () => {
  const r = await adminWebRoute(req({password: 'x', action: 'archive', id: 'default-1'}), {...env, ADMIN_PASSWORD: ''}, async () => new Response('[]'), respond);
  assert.equal(r.status, 503);
});
test('other paths are left alone', async () => {
  assert.equal(await adminWebRoute(new Request('https://w/api/other', {method: 'POST'}), env, async () => new Response('[]'), respond), null);
});
test('right password skips the playing song for everyone', async () => {
  const {f, calls} = fake();
  const r = await adminWebRoute(req({password: 'secret-pass', action: 'skip', slug: 'mel-lastman-square'}), env, f, respond);
  assert.equal(r.status, 200);
  assert.deepEqual(calls.find(([n]) => n === 'admin_queue')[1], {p_actor: 'website', p_slug: 'mel-lastman-square', p_action: 'skip', p_request: null});
});
test('right password pauses and starts the queue for everyone', async () => {
  for (const [action, flag] of [['pause', true], ['resume', false]]) {
    const {f, calls} = fake();
    const r = await adminWebRoute(req({password: 'secret-pass', action, slug: 'mel-lastman-square'}), env, f, respond);
    assert.equal(r.status, 200);
    assert.deepEqual(calls.find(([n]) => n === 'room_pause')[1], {p_actor: 'website', p_slug: 'mel-lastman-square', p_pause: flag});
  }
});
