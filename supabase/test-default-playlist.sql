-- Tests for default-playlist.sql. Run on a fresh test database after shared-radio.sql and default-playlist.sql.
\set ON_ERROR_STOP 1
insert into kinsmusic.sessions(id,slug,venue,status,submissions_open) values
  ('00000000-0000-0000-0000-0000000000c1','default-test','Test','open',true);
-- Three default songs found on YouTube, 3 minutes each. The rest stay pending and are skipped.
update kinsmusic.default_songs set video_id = 'def' || lpad(id::text, 8, '0'), title = label, duration_seconds = 180, status = 'ready' where id <= 3;

set role anon;
do $$ begin
  if has_table_privilege(current_user,'kinsmusic.default_songs','SELECT') then raise exception 'guests can read the default list'; end if;
  if has_function_privilege(current_user,'kinsmusic.save_default_song(integer,text,text,text,integer,text)','EXECUTE') then raise exception 'guests can change the default list'; end if;
end $$;
reset role;

set role service_role;
do $$ declare n integer; d1 uuid; d1v text; d2v text; r uuid := '00000000-0000-0000-0000-0000000000d1'; begin
  -- Empty queue: a default song starts right away.
  n := kinsmusic.radio_tick('default-test');
  if n <> 1 then raise exception 'empty queue tick made % changes, expected 1', n; end if;
  select id, video_id into d1, d1v from kinsmusic.song_requests where session_id='00000000-0000-0000-0000-0000000000c1' and status='playing' and is_default;
  if d1 is null then raise exception 'no default song playing'; end if;
  -- The queue on screen lists the other default songs coming up, without the one playing.
  if jsonb_array_length(kinsmusic.upcoming_defaults('00000000-0000-0000-0000-0000000000c1')) <> 2 then raise exception 'upcoming defaults should list the other 2 songs'; end if;
  if exists (select 1 from jsonb_array_elements(kinsmusic.upcoming_defaults('00000000-0000-0000-0000-0000000000c1')) e where e->>'video_id' = d1v) then raise exception 'the playing default is listed as upcoming'; end if;

  -- Someone requests a song while the default plays: it waits; the default is not cut off.
  insert into kinsmusic.song_requests(id,session_id,video_id,title,duration_seconds) values (r,'00000000-0000-0000-0000-0000000000c1','reqreqreq01','Request',200);
  if kinsmusic.radio_tick('default-test') <> 0 then raise exception 'the request cut off the default song'; end if;

  -- The default ends: the request plays right after it, at the same second.
  update kinsmusic.song_requests set started_at = now() - interval '181 seconds' where id = d1;
  update kinsmusic.song_requests set created_at = now() - interval '60 seconds' where id = r;
  n := kinsmusic.radio_tick('default-test');
  if (select status from kinsmusic.song_requests where id = r) <> 'playing' then raise exception 'request did not play after the default'; end if;
  if (select started_at from kinsmusic.song_requests where id = r) <> (select finished_at from kinsmusic.song_requests where id = d1) then raise exception 'request did not start when the default ended'; end if;

  -- The request ends with nothing else asked for: the defaults carry on, with a different song.
  update kinsmusic.song_requests set started_at = now() - interval '201 seconds' where id = r;
  n := kinsmusic.radio_tick('default-test');
  select video_id into d2v from kinsmusic.song_requests where session_id='00000000-0000-0000-0000-0000000000c1' and status='playing';
  if d2v is null then raise exception 'defaults did not carry on'; end if;
  if d2v = d1v then raise exception 'the same default played twice in a row'; end if;
  if not (select is_default from kinsmusic.song_requests where session_id='00000000-0000-0000-0000-0000000000c1' and status='playing') then raise exception 'carry-on song not marked default'; end if;

  -- Nobody had the page open for hours: the defaults start fresh from now, not hours of history.
  update kinsmusic.song_requests set started_at = now() - interval '3 hours' where session_id='00000000-0000-0000-0000-0000000000c1' and status='playing';
  n := kinsmusic.radio_tick('default-test');
  if n > 3 then raise exception 'filled the quiet time with % changes', n; end if;
  if (select started_at from kinsmusic.song_requests where session_id='00000000-0000-0000-0000-0000000000c1' and status='playing') < now() - interval '5 seconds' then raise exception 'default after a quiet time started in the past'; end if;
end $$;
reset role;
select 'DEFAULT PLAYLIST TESTS RAN' as result;
