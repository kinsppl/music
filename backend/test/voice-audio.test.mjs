import test from 'node:test'; import assert from 'node:assert/strict';
import {voiceAudioRoute, warmNoteAudio, AD_TEXT} from '../src/voice-audio.mjs';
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
test('an edited message is spoken with its new words, and the same words are made only once', async () => {
  const store = new Map(), before = globalThis.caches;
  globalThis.caches = {default: {match: async (r) => store.get(r.url)?.clone(), put: async (r, v) => { store.set(r.url, v); }}};
  try {
    const said = []; let note = 'Old words';
    const env = {AI: ai(said), SUPABASE_URL: 'https://db', SUPABASE_SERVICE_ROLE_KEY: 'k'};
    const f = async () => new Response(JSON.stringify([{public_note: note}]));
    const id = '11111111-2222-3333-4444-555555555555';
    const play = () => voiceAudioRoute(new Request('https://w/api/notes/' + id + '/audio'), env, f, respond);
    await warmNoteAudio(env, f, id);
    assert.equal((await play()).status, 200);
    assert.deepEqual(said, ['Old words']);
    note = 'New words';
    assert.equal((await play()).status, 200);
    assert.equal((await play()).status, 200);
    assert.deepEqual(said, ['Old words', 'New words']);
  } finally { globalThis.caches = before; }
});
