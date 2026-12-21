import test from 'node:test'; import assert from 'node:assert/strict';
import {voiceAudioRoute, AD_TEXT} from '../src/voice-audio.mjs';
const respond = (b, s = 200) => new Response(JSON.stringify(b), {status: s});
const ai = said => ({run: async (_m, o) => { said.push(o.text); return new Uint8Array([1, 2, 3]); }});
test('the voice ad is read in the natural voice', async () => {
  const said = [];
  const r = await voiceAudioRoute(new Request('https://w/api/voice-ad/audio'), {AI: ai(said)}, fetch, respond);
  assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'audio/mpeg'); assert.deepEqual(said, [AD_TEXT]);
});
test("a guest's message is read from their request", async () => {
  const said = [];
  const f = async () => new Response(JSON.stringify([{public_note: 'For my mom'}]));
  const r = await voiceAudioRoute(new Request('https://w/api/notes/11111111-2222-3333-4444-555555555555/audio'), {AI: ai(said), SUPABASE_URL: 'https://db', SUPABASE_SERVICE_ROLE_KEY: 'k'}, f, respond);
  assert.equal(r.status, 200); assert.deepEqual(said, ['For my mom']);
});
test('no message, no voice', async () => {
  const r = await voiceAudioRoute(new Request('https://w/api/notes/11111111-2222-3333-4444-555555555555/audio'), {AI: ai([]), SUPABASE_URL: 'https://db', SUPABASE_SERVICE_ROLE_KEY: 'k'}, async () => new Response('[]'), respond);
  assert.equal(r.status, 502);
});
