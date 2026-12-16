-- The same song can be queued more than once, and the auto playlist can play a song a guest also asked for.
\set ON_ERROR_STOP 1
update kinsmusic.sessions set status = 'closed' where status = 'open';
insert into kinsmusic.sessions(id,slug,venue,status,submissions_open) values
  ('00000000-0000-0000-0000-0000000000d1','repeat-test','Test','open',true);
do $$
declare sid uuid := '00000000-0000-0000-0000-0000000000d1'; v text;
begin
  select video_id into v from kinsmusic.default_songs where status = 'ready' order by md5((now() at time zone 'America/Toronto')::date::text || video_id) limit 1;
  -- Two guests ask for the same song.
  insert into kinsmusic.song_requests(session_id,video_id,title,channel_title,duration_seconds,status) values (sid,v,'Same','x',180,'queued'),(sid,v,'Same','x',180,'queued');
  if (select count(*) from kinsmusic.song_requests where session_id = sid and video_id = v and status = 'queued') <> 2 then raise exception 'repeat request refused'; end if;
  -- The auto playlist can also play it while a guest copy waits.
  insert into kinsmusic.song_requests(session_id,video_id,title,channel_title,duration_seconds,status,started_at,is_default) values (sid,v,'Same','x',180,'playing',now(),true);
  if (select count(*) from kinsmusic.song_requests where session_id = sid and video_id = v and status in ('queued','playing')) <> 3 then raise exception 'auto copy refused'; end if;
end $$;
delete from kinsmusic.sessions where id = '00000000-0000-0000-0000-0000000000d1';
select 'REPEAT TESTS RAN';
