-- Tests for room-pause.sql. Run after default-playlist.sql and room-pause.sql.
\set ON_ERROR_STOP 1
update kinsmusic.sessions set status = 'closed' where status = 'open';
insert into kinsmusic.sessions(id,slug,venue,status,submissions_open) values
  ('00000000-0000-0000-0000-0000000000e1','pause-test','Test','open',true);
update kinsmusic.default_songs set video_id = 'def' || lpad(id::text, 8, '0'), title = label, duration_seconds = 180, status = 'ready' where id <= 3;

set role anon;
do $$ begin
  if has_function_privilege(current_user,'kinsmusic.room_pause(text,text,boolean)','EXECUTE') then raise exception 'guests can pause the room'; end if;
end $$;
reset role;

set role service_role;
do $$ declare sid uuid := '00000000-0000-0000-0000-0000000000e1'; r uuid := '00000000-0000-0000-0000-0000000000e2'; res jsonb; s0 timestamptz; s1 timestamptz; begin
  -- A request playing, started 100 seconds ago.
  insert into kinsmusic.song_requests(id,session_id,video_id,title,duration_seconds,status,started_at,created_at)
    values (r,sid,'reqreqreq02','Request',200,'playing',now() - interval '100 seconds',now() - interval '100 seconds');
  res := kinsmusic.room_pause('42', null, true);
  if (res->>'paused')::boolean is not true or res->>'room' <> 'pause-test' then raise exception 'pause result %', res; end if;
  if (res->>'position')::int not between 99 and 101 then raise exception 'paused at wrong second %', res; end if;
  if (select paused_at from kinsmusic.playback_state where session_id = sid) is null then raise exception 'not paused'; end if;
  -- While paused, the clock stands still even long past the song's end.
  update kinsmusic.song_requests set started_at = started_at - interval '1 hour' where id = r;
  update kinsmusic.playback_state set paused_at = paused_at - interval '1 hour' where session_id = sid;
  if kinsmusic.radio_tick('pause-test') <> 0 then raise exception 'the queue moved while paused'; end if;
  if (select status from kinsmusic.song_requests where id = r) <> 'playing' then raise exception 'paused song was finished'; end if;
  -- Pausing twice changes nothing.
  perform kinsmusic.room_pause('42', 'pause-test', true);
  select started_at into s0 from kinsmusic.song_requests where id = r;
  -- Resume: the song carries on from the second it was paused at (about 100 s in), not an hour later.
  res := kinsmusic.room_pause('42', 'pause-test', false);
  select started_at into s1 from kinsmusic.song_requests where id = r;
  if extract(epoch from (now() - s1)) not between 99 and 102 then raise exception 'resume lost time: % s in', extract(epoch from (now() - s1)); end if;
  if (select status from kinsmusic.song_requests where id = r) <> 'playing' then raise exception 'song not playing after resume'; end if;
  if (select paused_at from kinsmusic.playback_state where session_id = sid) is not null then raise exception 'still paused'; end if;
  -- Resuming again changes nothing.
  perform kinsmusic.room_pause('42', 'pause-test', false);
  if (select started_at from kinsmusic.song_requests where id = r) <> s1 then raise exception 'second resume moved the song'; end if;
  -- Two open rooms: the room name is needed.
  insert into kinsmusic.sessions(slug,venue,status,submissions_open) values ('pause-test-2','Test 2','open',true);
  begin perform kinsmusic.room_pause('42', null, true); raise exception 'paused without a room name'; exception when others then if sqlerrm <> 'more than one open room' then raise; end if; end;
  delete from kinsmusic.sessions where slug = 'pause-test-2';
end $$;
reset role;
select 'ROOM PAUSE TESTS RAN';
