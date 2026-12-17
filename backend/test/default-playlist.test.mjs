import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveDefaultSongs, resetDefaultCheck} from '../src/default-playlist.mjs';
const env = {SUPABASE_URL:'https://db.example.com', SUPABASE_SERVICE_ROLE_KEY:'k', YOUTUBE_API_KEY:'y'};
const video = (id, seconds) => ({id, status:{embeddable:true, privacyStatus:'public'}, snippet:{title:'Song '+id, channelTitle:'Ch', categoryId:'10', liveBroadcastContent:'none'}, contentDetails:{duration:'PT'+seconds+'S'}});
test('finds unchecked default songs on YouTube and saves them', async () => {
  resetDefaultCheck();
  const saved = [];
  const fetcher = async (url, init) => {
    const u = String(url);
    if (u.includes('/rest/v1/default_songs')) return new Response(JSON.stringify([{id:1, query:'a song', video_id:null}, {id:2, query:'pinned', video_id:'bbbbbbbbbbb'}, {id:3, query:'too long', video_id:'ccccccccccc'}]));
    if (u.includes('/rpc/reserve_')) return new Response('true');
    if (u.includes('/rpc/save_default_song')) { saved.push(JSON.parse(init.body)); return new Response(''); }
    if (u.includes('/youtube/v3/search')) return new Response(JSON.stringify({items:[{id:{videoId:'aaaaaaaaaaa'}}]}));
    if (u.includes('/youtube/v3/videos')) return new Response(JSON.stringify({items:[video('aaaaaaaaaaa', 200), video('bbbbbbbbbbb', 180), video('ccccccccccc', 5000)]}));
    throw Error('unexpected '+u);
  };
  assert.equal(await resolveDefaultSongs(env, fetcher), 3);
  assert.deepEqual(saved.map(s => [s.p_id, s.p_video, s.p_duration]), [[1, 'aaaaaaaaaaa', 200], [2, 'bbbbbbbbbbb', 180], [3, null, null]]);
  // Called again right away: it waits 10 minutes before looking again.
  assert.equal(await resolveDefaultSongs(env, fetcher), 0);
});
test('stops when the daily YouTube quota is used up', async () => {
  resetDefaultCheck();
  const fetcher = async (url) => {
    const u = String(url);
    if (u.includes('/rest/v1/default_songs')) return new Response(JSON.stringify([{id:1, query:'a song', video_id:null}]));
    if (u.includes('/rpc/reserve_api_quota')) return new Response('false');
    throw Error('should not get here: '+u);
  };
  assert.equal(await resolveDefaultSongs(env, fetcher), 0);
});
