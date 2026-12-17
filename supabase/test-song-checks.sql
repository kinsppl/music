\set ON_ERROR_STOP 1
do $$
begin
  delete from kinsmusic_private.song_strikes where key like 'test-%'; delete from kinsmusic_private.song_pauses where key like 'test-%';
  if kinsmusic.song_strike('test-a', true) <> 0 then raise exception '1st strike paused'; end if;
  if kinsmusic.song_strike('test-a', true) <> 0 then raise exception '2nd strike paused'; end if;
  if kinsmusic.song_strike('test-a', true) <> 180 then raise exception '3rd strike did not pause'; end if;
  if kinsmusic.song_strike('test-a', false) < 170 then raise exception 'pause not kept'; end if;
  if kinsmusic.song_strike('test-b', false) <> 0 then raise exception 'another phone paused'; end if;
  update kinsmusic_private.song_pauses set until = now() - interval '1 second' where key = 'test-a';
  if kinsmusic.song_strike('test-a', false) <> 0 then raise exception 'pause did not end'; end if;
  if kinsmusic.song_strike('test-a', true) <> 0 then raise exception 'count did not start over'; end if;
  delete from kinsmusic_private.song_strikes where key like 'test-%'; delete from kinsmusic_private.song_pauses where key like 'test-%';
end $$;
select 'SONG CHECK TESTS RAN';
