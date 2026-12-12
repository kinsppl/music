import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlaybackController} from '../src/playback-controller.mjs';
const song=(id,revision)=>({revision,song:{id,video_id:id}});
function fixture(){const calls=[],events=[];let next=null;const c=createPlaybackController({player:{async load(id,e){calls.push(id);events.push(e)},async stop(){calls.push('stop')}},async advance(e){calls.push(e.outcome);return next;}});return {c,calls,events,setNext(v){next=v}}}
test('plays next song after completion',async()=>{const f=fixture();await f.c.sync(song('a',1));f.setNext(song('b',2));await f.events[0].ended();assert.deepEqual(f.calls,['a','played','b']);});
test('ignores stale duplicate completion',async()=>{const f=fixture();await f.c.sync(song('a',1));f.setNext(song('b',2));await f.events[0].ended();await f.events[0].ended();assert.deepEqual(f.calls,['a','played','b']);});
test('does not restart current song',async()=>{const f=fixture();await f.c.sync(song('a',1));await f.c.sync(song('a',1));assert.deepEqual(f.calls,['a']);});
test('skips failed song',async()=>{const f=fixture();await f.c.sync(song('a',1));f.setNext(song('b',2));await f.events[0].error();assert.deepEqual(f.calls,['a','failed','b']);});
test('stop ignores old events',async()=>{const f=fixture();await f.c.sync(song('a',1));await f.c.stop();await f.events[0].ended();assert.deepEqual(f.calls,['a','stop']);});
