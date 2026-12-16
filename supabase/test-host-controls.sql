-- Tests for host-controls.sql. Run after shared-bootstrap, default-playlist and host-controls.
\set ON_ERROR_STOP 1
insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000f1'), ('00000000-0000-0000-0000-0000000000f2');
insert into kinsmusic_private.hosts(user_id) values ('00000000-0000-0000-0000-0000000000f1');
insert into kinsmusic.sessions(id,slug,venue,status,submissions_open) values ('00000000-0000-0000-0000-0000000000f9','host-test','Test','open',true);
insert into kinsmusic.song_requests(id,session_id,video_id,title,duration_seconds,created_at) values
  ('00000000-0000-0000-0000-0000000000fa','00000000-0000-0000-0000-0000000000f9','hosthost001','One',300,now()-interval '1 minute'),
  ('00000000-0000-0000-0000-0000000000fb','00000000-0000-0000-0000-0000000000f9','hosthost002','Two',200,now()-interval '1 minute'),
  ('00000000-0000-0000-0000-0000000000fc','00000000-0000-0000-0000-0000000000f9','hosthost003','Three',200,now()-interval '1 minute');

set role anon;
do $$ begin
  if has_function_privilege(current_user,'kinsmusic.host_skip(uuid,text)','EXECUTE') then raise exception 'guests can skip'; end if;
end $$;
reset role;

set role service_role;
do $$ declare s timestamptz; begin
  perform kinsmusic.radio_tick('host-test');
  -- A guest (not a host) is refused.
  begin
    perform kinsmusic.host_skip('00000000-0000-0000-0000-0000000000f2','host-test');
    raise exception 'a guest was allowed to skip';
  exception when insufficient_privilege then null; end;
  -- Jump to 4:40 of song One: its start time moves so every phone lands on 4:40.
  if not kinsmusic.host_seek('00000000-0000-0000-0000-0000000000f1','host-test',280) then raise exception 'seek failed'; end if;
  select started_at into s from kinsmusic.song_requests where id='00000000-0000-0000-0000-0000000000fa';
  if abs(extract(epoch from (now() - s)) - 280) > 1 then raise exception 'seek put the song at the wrong second'; end if;
  -- Remove song Three from the queue.
  if not kinsmusic.host_remove('00000000-0000-0000-0000-0000000000f1','host-test','00000000-0000-0000-0000-0000000000fc') then raise exception 'remove failed'; end if;
  if (select status from kinsmusic.song_requests where id='00000000-0000-0000-0000-0000000000fc') <> 'removed' then raise exception 'song not removed'; end if;
  -- Skip: One ends now, Two starts now.
  if not kinsmusic.host_skip('00000000-0000-0000-0000-0000000000f1','host-test') then raise exception 'skip failed'; end if;
  if (select status from kinsmusic.song_requests where id='00000000-0000-0000-0000-0000000000fa') <> 'skipped' then raise exception 'song not skipped'; end if;
  if (select status from kinsmusic.song_requests where id='00000000-0000-0000-0000-0000000000fb') <> 'playing' then raise exception 'next song did not start'; end if;
end $$;
reset role;
select 'HOST CONTROL TESTS RAN' as result;
