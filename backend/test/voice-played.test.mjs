import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceAudioRoute} from '../src/voice-audio.mjs';
const env = {SUPABASE_URL: 'https://db.example.com', SUPABASE_SERVICE_ROLE_KEY: 'service'};
const respond = (b, s = 200) => new Response(JSON.stringify(b), {status: s, headers: {'content-type': 'application/json'}});
const ID = '11111111-2222-4333-8444-555555555555';
test('a phone reports a voice message as played: the server records it once', async () => {
  const calls = [];
  const f = async (u, o) => { calls.push([String(u), o]); return new Response('true'); };
  const r = await voiceAudioRoute(new Request('https://w/api/notes/' + ID + '/played', {method: 'POST'}), env, f, respond);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), {ok: true});
  assert.ok(calls[0][0].endsWith('/rest/v1/rpc/note_played'));
  assert.deepEqual(JSON.parse(calls[0][1].body), {p_id: ID});
});
test('played: a bad id is not handled, a database error is 502', async () => {
  assert.equal(await voiceAudioRoute(new Request('https://w/api/notes/nope/played', {method: 'POST'}), env, async () => new Response('true'), respond), null);
  const r = await voiceAudioRoute(new Request('https://w/api/notes/' + ID + '/played', {method: 'POST'}), env, async () => new Response('x', {status: 500}), respond);
  assert.equal(r.status, 502);
});
