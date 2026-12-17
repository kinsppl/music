import test from 'node:test'; import assert from 'node:assert/strict';
import {reviewSong} from '../src/song-check.mjs';
const v = (o = {}) => ({snippet: {title: 'Way Maker', categoryId: '10', channelTitle: 'Leeland', ...o.snippet}, contentDetails: {...o.contentDetails}, topicDetails: o.topicDetails});
test('a real song passes', () => assert.equal(reviewSong(v(), 240).ok, true));
test('hours-long videos are refused', () => assert.equal(reviewSong(v(), 3 * 3600).reason, 'long'));
test('over 7 minutes is refused', () => assert.equal(reviewSong(v(), 7 * 60 + 1).reason, 'long'));
test('under a minute is refused', () => assert.equal(reviewSong(v(), 30).reason, 'short'));
test('videos that are not music are refused', () => assert.equal(reviewSong(v({snippet: {categoryId: '22', channelTitle: 'Some Vlog'}}), 240).reason, 'not_music'));
test('official Topic channels count as music', () => assert.equal(reviewSong(v({snippet: {categoryId: '22', channelTitle: 'Hillsong Worship - Topic'}}), 240).ok, true));
test('music topics count as music', () => assert.equal(reviewSong(v({snippet: {categoryId: '24', channelTitle: 'X'}, topicDetails: {topicCategories: ['https://en.wikipedia.org/wiki/Christian_music']}}), 240).ok, true));
test('age-restricted is refused', () => assert.equal(reviewSong(v({contentDetails: {contentRating: {ytRating: 'ytAgeRestricted'}}}), 240).reason, 'explicit'));
test('explicit titles are refused', () => assert.equal(reviewSong(v({snippet: {title: 'Song Name (Explicit)'}}), 200).reason, 'explicit'));

import {createWorker} from '../src/index.mjs';
import {adTicket} from '../src/extras.mjs';
const GUEST = '11111111-2222-4333-8444-555555555555';
const env = {SUPABASE_URL: 'https://db.example.com', SUPABASE_SERVICE_ROLE_KEY: 'srv', SUPABASE_ANON_KEY: 'anon', YOUTUBE_API_KEY: 'yt', TURNSTILE_SECRET: 'ts', GUEST_HASH_SECRET: 'guest-secret', ALLOWED_ORIGINS: 'https://kinsppl.github.io', YOUTUBE_DAILY_UNITS: '10000'};
const json = d => new Response(JSON.stringify(d), {headers: {'content-type': 'application/json'}});
function fake(video, strike) {
  const calls = [];
  const fetcher = async (input, init = {}) => {
    const url = String(input); calls.push({url, body: init.body});
    if (url.includes('turnstile')) return json({success: true});
    if (url.includes('/rpc/reserve_')) return json(true);
    if (url.includes('/rpc/song_strike')) return json(strike(JSON.parse(init.body)));
    if (url.includes('youtube/v3/videos')) return json({items: [video]});
    if (url.includes('/rpc/submit_noted_song')) return json('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
    return json({});
  };
  return {fetcher, calls};
}
const long = {id: 'abcdefghijk', status: {embeddable: true, privacyStatus: 'public'}, snippet: {title: '3 hour sermon', channelTitle: 'Church', categoryId: '29', liveBroadcastContent: 'none'}, contentDetails: {duration: 'PT3H'}};
const post = async body => new Request('https://music.example.com/api/sessions/test-open/requests', {method: 'POST', headers: {'CF-Connecting-IP': '203.0.113.7'}, body: JSON.stringify({token: 't', guest_id: GUEST, video_id: 'abcdefghijk', ad_ticket: await adTicket(env, GUEST, Date.now() - 6000), ...body})});
test('a long video is refused with a clear message and counted', async () => {
  const {fetcher, calls} = fake(long, () => 0);
  const r = await createWorker(fetcher).fetch(await post({}), env);
  assert.equal(r.status, 422); assert.match((await r.json()).error, /too long for a song/);
  assert.ok(calls.some(c => c.url.includes('song_strike') && JSON.parse(c.body).p_add === true));
  assert.ok(!calls.some(c => c.url.includes('submit_noted_song')));
});
test('the 3rd refused song pauses the phone for 3 minutes', async () => {
  const {fetcher} = fake(long, a => (a.p_add ? 180 : 0));
  const r = await createWorker(fetcher).fetch(await post({}), env);
  assert.equal(r.status, 429); assert.match((await r.json()).error, /try again in 3 minutes/);
});
test('a paused phone is stopped before anything else', async () => {
  const {fetcher, calls} = fake(long, () => 120);
  const r = await createWorker(fetcher).fetch(await post({}), env);
  assert.equal(r.status, 429);
  assert.ok(!calls.some(c => c.url.includes('youtube')));
});
