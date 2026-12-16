import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../src/index.mjs';
import {noiseLimit} from '../src/noise-report.mjs';
const env = {TURNSTILE_SECRET:'s',TELEGRAM_BOT_TOKEN:'t',TELEGRAM_ADMIN_ID:'1'};
const post = body => new Request('https://api.example.com/api/noise/report',{method:'POST',body:JSON.stringify(body)});
test('noise limit by Toronto time', () => {
  assert.equal(noiseLimit(new Date('2026-12-16T18:00:00Z')).db, 55); // 1 pm Toronto
  assert.equal(noiseLimit(new Date('2026-12-17T05:00:00Z')).db, 50); // midnight Toronto
});
test('noise report rejects missing configuration', async () => {
  const r = await createWorker().fetch(post({reason:'loud',token:'x'}), {});
  assert.equal(r.status, 503);
});
test('noise report rejects an unknown reason', async () => {
  const r = await createWorker(async () => { throw Error('no network'); }).fetch(post({reason:'nope',token:'x'}), env);
  assert.equal(r.status, 400);
});
test('noise report rejects a failed spam check', async () => {
  const r = await createWorker(async () => new Response(JSON.stringify({success:false}))).fetch(post({reason:'loud',token:'x'}), env);
  assert.equal(r.status, 403);
});
test('noise report sends the reading to Telegram', async () => {
  const calls = [];
  const fetcher = async (url, init) => { calls.push([String(url), init]); return new Response(JSON.stringify({success:true, ok:true})); };
  const r = await createWorker(fetcher).fetch(post({reason:'loud',note:'Very loud bass',contact:'a@b.co',peak:72.4,average:64,seconds:18,session:'mel-lastman-square',token:'x'}), env);
  assert.equal(r.status, 201);
  const [url, init] = calls[1];
  assert.match(url, /sendMessage$/);
  const body = JSON.parse(init.body);
  assert.equal(body.chat_id, '1');
  assert.match(body.text, /Problem: Too loud/);
  assert.match(body.text, /loudest 72 dB, average 64 dB over 18 s/);
  assert.match(body.text, /Note: Very loud bass/);
});
