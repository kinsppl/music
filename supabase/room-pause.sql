-- Pause and resume the whole room, from the host's Telegram. Run this once in Supabase.
-- While paused, the queue stands still: no song moves on, and every phone stops at the same second.
-- On resume, the playing song's start time moves forward by the paused time, so nothing is lost.
-- The host's pause: set while the whole room is paused (from Telegram).
alter table kinsmusic.playback_state add column if not exists paused_at timestamptz;
-- The same song may be queued more than once (Auto and Requested are told apart on screen).
drop index if exists kinsmusic.one_active_video;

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

revoke all on function kinsmusic.radio_tick(text) from public, anon, authenticated;
grant execute on function kinsmusic.radio_tick(text) to service_role;

-- p_slug null: the one open room (more than one open room needs the room name).
create or replace function kinsmusic.room_pause(p_actor text, p_slug text, p_pause boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare sid uuid; slug text; was timestamptz; song text; pos integer;
begin
  if p_slug is null then
    if (select count(*) from kinsmusic.sessions where status = 'open') > 1 then raise exception 'more than one open room'; end if;
    select s.id, s.slug into sid, slug from kinsmusic.sessions s where s.status = 'open' limit 1;
  else
    select s.id, s.slug into sid, slug from kinsmusic.sessions s where s.slug = p_slug and s.status = 'open';
  end if;
  if sid is null then raise exception 'open room required'; end if;
  insert into kinsmusic.playback_state(session_id) values (sid) on conflict do nothing;
  if p_pause then
    perform kinsmusic.radio_tick(slug);  -- bring the clock up to now first
    perform 1 from kinsmusic.sessions where id = sid for update;
    update kinsmusic.playback_state set paused_at = now(), status = 'paused', revision = revision + 1, updated_at = now()
      where session_id = sid and paused_at is null;
  else
    perform 1 from kinsmusic.sessions where id = sid for update;
    select paused_at into was from kinsmusic.playback_state where session_id = sid;
    if was is not null then
      update kinsmusic.song_requests set started_at = started_at + (now() - was)
        where session_id = sid and status = 'playing' and started_at is not null;
      update kinsmusic.playback_state set paused_at = null, status = 'playing', revision = revision + 1, updated_at = now()
        where session_id = sid;
    end if;
    perform kinsmusic.radio_tick(slug);
  end if;
  insert into kinsmusic_private.admin_actions(actor, action, target_id) values (p_actor, case when p_pause then 'pause_music' else 'resume_music' end, sid);
  select title, greatest(0, floor(extract(epoch from (coalesce((select paused_at from kinsmusic.playback_state where session_id = sid), now()) - started_at))))::integer
    into song, pos from kinsmusic.song_requests where session_id = sid and status = 'playing' limit 1;
  return jsonb_build_object('paused', p_pause, 'room', slug, 'title', song, 'position', pos);
end $$;
revoke all on function kinsmusic.room_pause(text, text, boolean) from public, anon, authenticated;
grant execute on function kinsmusic.room_pause(text, text, boolean) to service_role;
