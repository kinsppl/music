-- The voice ad plays after every 2 songs (it was 4). Same radio clock as start-paused.sql, with that one number changed.
-- Run once in the Supabase SQL editor.
create or replace function kinsmusic.radio_tick(p_slug text)
returns integer language plpgsql security definer set search_path='' as $$
declare
  sid uuid;
  cur record;
  nxt uuid;
  def record;
  ends timestamptz;
  start_at timestamptz;
  changes integer := 0;
begin
  select id into sid from kinsmusic.sessions where slug = p_slug and status = 'open' for update;
  if sid is null then return 0; end if;
  insert into kinsmusic.playback_state(session_id) values (sid) on conflict do nothing;
  -- Paused by the host: the clock stands still, nothing moves on.
  if exists (select 1 from kinsmusic.playback_state where session_id = sid and paused_at is not null) then return 0; end if;
  loop
    start_at := null;
    select id, started_at, video_id, duration_seconds, public_note into cur
      from kinsmusic.song_requests where session_id = sid and status = 'playing' limit 1 for update;
    if found then
      ends := coalesce(cur.started_at, now()) + make_interval(secs => kinsmusic.radio_slot(cur.video_id, cur.duration_seconds, cur.public_note));
      exit when ends > now();
      update kinsmusic.song_requests set status = 'played', finished_at = ends where id = cur.id;
      start_at := ends;
      changes := changes + 1;
    end if;
    -- The voice ad: after every 2 songs since the last ad or since the host pressed Start (whichever is later), a short spoken ad (16 seconds) plays for everyone,
    -- then the queue carries on. It is an announcement row with no video, marked is_default.
    if (select count(*) from kinsmusic.song_requests s
          where s.session_id = sid and s.video_id is not null and s.status in ('played','skipped','playing')
            and s.started_at >= greatest(
                  coalesce((select max(x.started_at) from kinsmusic.song_requests x
                            where x.session_id = sid and x.is_default and x.video_id is null), '-infinity'::timestamptz),
                  coalesce((select ps.resumed_at from kinsmusic.playback_state ps where ps.session_id = sid), '-infinity'::timestamptz))) >= 2 then
      if start_at is not null and start_at < now() - interval '30 minutes' then start_at := now(); end if;
      insert into kinsmusic.song_requests(session_id, video_id, title, channel_title, duration_seconds, status, started_at, is_default, announcement_text)
        values (sid, null, 'Add your song', 'Kinsppl', 16, 'playing', coalesce(start_at, now()), true,
                'Are you enjoying the music? Play your favourite song live, for free. Scan the QR code to add your song to the queue! Sign up for Kinsppl, an experience sharing platform.');
      changes := changes + 1;
      exit when changes > 400;
      continue;
    end if;
    select id into nxt from kinsmusic.song_requests
      where session_id = sid and status = 'queued'
      order by priority_rank desc, position limit 1 for update;
    if nxt is not null then
      update kinsmusic.song_requests
        set status = 'playing', started_at = greatest(coalesce(start_at, now()), created_at)
        where id = nxt;
    else
      -- Nothing requested: play the next default song. After a long quiet time (nobody had the page
      -- open), the defaults start fresh from now instead of filling hours with songs nobody heard.
      if start_at is not null and start_at < now() - interval '30 minutes' then start_at := now(); end if;
      select d.* into def from kinsmusic.default_songs d where d.id = kinsmusic.next_default_song(sid);
      exit when not found;
      insert into kinsmusic.song_requests(session_id, video_id, title, channel_title, duration_seconds, thumbnail_url, status, started_at, is_default)
        values (sid, def.video_id, coalesce(def.title, def.label), def.channel_title, def.duration_seconds, def.thumbnail_url, 'playing', coalesce(start_at, now()), true);
    end if;
    changes := changes + 1;
    exit when changes > 400;
  end loop;
  if changes > 0 then
    update kinsmusic.playback_state ps
      set current_request_id = p.id,
          status = case when p.id is null then 'idle' else 'playing' end,
          revision = ps.revision + 1,
          updated_at = now()
      from (select (select id from kinsmusic.song_requests where session_id = sid and status = 'playing' limit 1) as id) p
      where ps.session_id = sid;
  end if;
  return changes;
end $$;

notify pgrst, 'reload schema';
