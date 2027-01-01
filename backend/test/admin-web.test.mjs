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
test('location: right password saves a rounded spot and the OpenStreetMap place name', async () => {
  const calls = [];
  const f = async (u, o) => { const s = String(u); calls.push([s, o]);
    if (s.includes('/rpc/admin_password_check')) return new Response('true');
    if (s.includes('nominatim')) return new Response(JSON.stringify({name: 'Yonge-Dundas Square', address: {road: 'Yonge Street'}}));
    if (s.includes('/rest/v1/sessions') && (!o?.method || o.method === 'GET')) return new Response(JSON.stringify([{id: RID, place: null, place_lat: null, place_lng: null}]));
    return new Response(null, {status: 204}); };
  const r = await adminWebRoute(req({password: 'secret-pass', action: 'location', slug: 'mel-lastman-square', lat: 43.656123, lng: -79.380456}), env, f, respond);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).place, 'Yonge-Dundas Square');
  const patch = calls.find(([, o]) => o?.method === 'PATCH');
  const body = JSON.parse(patch[1].body);
  assert.equal(body.place_lat, 43.6561); assert.equal(body.place_lng, -79.3805); assert.equal(body.place, 'Yonge-Dundas Square');
  assert.ok(calls.find(([u]) => u.includes('nominatim'))[1].headers['user-agent'].includes('Kinsmusic'));
});
test('location: a small move keeps the name without asking OpenStreetMap again', async () => {
  const calls = [];
  const f = async (u, o) => { const s = String(u); calls.push(s);
    if (s.includes('/rpc/admin_password_check')) return new Response('true');
    if (s.includes('/rest/v1/sessions') && (!o?.method || o.method === 'GET')) return new Response(JSON.stringify([{id: RID, place: 'Mel Lastman Square', place_lat: 43.7676, place_lng: -79.4146}]));
    return new Response(null, {status: 204}); };
  const r = await adminWebRoute(req({password: 'secret-pass', action: 'location', slug: 'mel-lastman-square', lat: 43.7677, lng: -79.4147}), env, f, respond);
  assert.equal((await r.json()).place, 'Mel Lastman Square');
  assert.ok(!calls.some(u => u.includes('nominatim')));
});
test('location: wrong password and bad numbers are refused', async () => {
  const {f} = fake();
  assert.equal((await adminWebRoute(req({password: 'nope', action: 'location', slug: 'mel-lastman-square', lat: 1, lng: 1}), env, f, respond)).status, 401);
  assert.equal((await adminWebRoute(req({password: 'secret-pass', action: 'location', slug: 'mel-lastman-square', lat: 999, lng: 1}), env, f, respond)).status, 400);
});
test('place name falls back to the street and area when the spot has no name', async () => {
  const {placeName} = await import('../src/admin-web.mjs');
  const f = async () => new Response(JSON.stringify({name: '', address: {road: 'Yonge Street', neighbourhood: 'Willowdale'}}));
  assert.equal(await placeName(43.7, -79.4, f), 'Yonge Street, Willowdale');
});
test('History: the owner puts a song straight back into the queue', async () => {
  const calls = [];
  const f = async (u, o) => { const s = String(u); const name = s.split('/rpc/')[1]; const args = o?.body ? JSON.parse(o.body) : null; calls.push([name || s, args]);
    if (name === 'admin_password_check') return new Response('true');
    if (s.includes('/rest/v1/song_requests')) return new Response(JSON.stringify([{video_id: 'abcdefghijk', title: 'Song', channel_title: 'Artist', duration_seconds: 200, thumbnail_url: null}]));
    if (name === 'submit_noted_song') return new Response(JSON.stringify('99999999-2222-3333-4444-555555555555'));
    return new Response('[]'); };
  const r = await adminWebRoute(req({password: 'secret-pass', action: 'requeue', id: RID, slug: 'mel-lastman-square'}), env, f, respond);
  assert.equal(r.status, 200);
  const sub = calls.find(([n]) => n === 'submit_noted_song')[1];
  assert.equal(sub.p_video_id, 'abcdefghijk'); assert.equal(sub.p_guest_hash, 'admin:website');
});
test('History: the owner adds a song to the auto songs', async () => {
  const calls = [];
  const f = async (u, o) => { const name = String(u).split('/rpc/')[1]; const args = o?.body ? JSON.parse(o.body) : null; calls.push([name, args]);
    if (name === 'admin_password_check') return new Response('true');
    if (name === 'add_default_from_request') return new Response(JSON.stringify('added'));
    return new Response('[]'); };
  const r = await adminWebRoute(req({password: 'secret-pass', action: 'add_default', id: RID}), env, f, respond);
  assert.equal(r.status, 200); assert.equal((await r.json()).result, 'added');
  assert.deepEqual(calls.find(([n]) => n === 'add_default_from_request')[1], {p_request: RID});
});
test('a hidden auto song can be deleted for good', async () => {
  const calls = [];
  const f = async (u, o) => { const name = String(u).split('/rpc/')[1]; const args = o?.body ? JSON.parse(o.body) : null; calls.push([name, args]);
    if (name === 'admin_password_check') return new Response('true');
    if (name === 'admin_delete_default') return new Response('true');
    return new Response('[]'); };
  const r = await adminWebRoute(req({password: 'secret-pass', action: 'purge', id: 'default-7'}), env, f, respond);
  assert.equal(r.status, 200);
  assert.deepEqual(calls.find(([n]) => n === 'admin_delete_default')[1], {p_id: 7});
});
test('each try is counted first, and only the right password is taken off the count', async () => {
  const names = c => c.map(([n]) => n).filter(n => n?.startsWith('admin_password'));
  const wrong = fake(), right = fake();
  await adminWebRoute(req({password: 'nope', action: 'remove', id: RID, slug: 'mel-lastman-square'}), env, wrong.f, respond);
  await adminWebRoute(req({password: 'secret-pass', action: 'remove', id: RID, slug: 'mel-lastman-square'}), env, right.f, respond);
  assert.deepEqual(names(wrong.calls), ['admin_password_check']);
  assert.deepEqual(names(right.calls), ['admin_password_check', 'admin_password_ok']);
  assert.equal(right.calls[0][1].p_failed, true);
});
