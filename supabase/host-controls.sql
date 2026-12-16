-- Host mode: the signed-in host of the music can skip the song playing, jump to any point in it
-- (every phone follows), and remove songs from the queue. Guests can't do any of this.
-- Run in the Supabase SQL editor. Safe to run again.

-- Is this signed-in person a host?
create or replace function kinsmusic.is_host(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from kinsmusic_private.hosts where user_id = p_user)
$$;

-- Jump the song playing now to p_position seconds. Every phone follows, because they all play
-- from the song's start time. A voice message read before the song is counted in.
create or replace function kinsmusic.host_seek(p_user uuid, p_slug text, p_position integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare sid uuid; cur record; pad integer;
begin
  if not kinsmusic.is_host(p_user) then raise exception 'host required' using errcode = '42501'; end if;
  if p_position is null or p_position < 0 or p_position > 3600 then raise exception 'invalid position'; end if;
  select id into sid from kinsmusic.sessions where slug = p_slug and status = 'open';
  if sid is null then return false; end if;
  select id, video_id, duration_seconds, public_note into cur
    from kinsmusic.song_requests where session_id = sid and status = 'playing' limit 1 for update;
  if not found or cur.video_id is null then return false; end if;
  pad := kinsmusic.radio_slot(cur.video_id, cur.duration_seconds, cur.public_note) - coalesce(cur.duration_seconds, 240);
  update kinsmusic.song_requests
     set started_at = now() - make_interval(secs => least(p_position, greatest(coalesce(cur.duration_seconds, 240) - 1, 0)) + pad)
   where id = cur.id;
  update kinsmusic.playback_state set revision = revision + 1, updated_at = now() where session_id = sid;
  return true;
end $$;

-- Skip the song playing now: it ends for everyone and the next one starts.
create or replace function kinsmusic.host_skip(p_user uuid, p_slug text)
returns boolean language plpgsql security definer set search_path='' as $$
declare sid uuid; cur uuid;
begin
  if not kinsmusic.is_host(p_user) then raise exception 'host required' using errcode = '42501'; end if;
  select id into sid from kinsmusic.sessions where slug = p_slug and status = 'open';
  if sid is null then return false; end if;
  select id into cur from kinsmusic.song_requests where session_id = sid and status = 'playing' limit 1 for update;
  if cur is null then return false; end if;
  update kinsmusic.song_requests set status = 'skipped', finished_at = now() where id = cur;
  perform kinsmusic.radio_tick(p_slug);
  return true;
end $$;

-- Take a song that is waiting out of the queue.
create or replace function kinsmusic.host_remove(p_user uuid, p_slug text, p_request uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
  if not kinsmusic.is_host(p_user) then raise exception 'host required' using errcode = '42501'; end if;
  select id into sid from kinsmusic.sessions where slug = p_slug and status = 'open';
  if sid is null then return false; end if;
  update kinsmusic.song_requests set status = 'removed', finished_at = now()
   where id = p_request and session_id = sid and status = 'queued';
  if not found then return false; end if;
  update kinsmusic.playback_state set revision = revision + 1, updated_at = now() where session_id = sid;
  return true;
end $$;

revoke all on function kinsmusic.is_host(uuid), kinsmusic.host_seek(uuid,text,integer), kinsmusic.host_skip(uuid,text), kinsmusic.host_remove(uuid,text,uuid) from public, anon, authenticated;
grant execute on function kinsmusic.is_host(uuid), kinsmusic.host_seek(uuid,text,integer), kinsmusic.host_skip(uuid,text), kinsmusic.host_remove(uuid,text,uuid) to service_role;
