-- Fix 1: the same song can be in the queue more than once (two guests asking for it, or a guest
-- asking for a song the auto playlist also has). The queue tells them apart: Auto or Requested.
drop index if exists kinsmusic.one_active_video;

-- Fix 2: room_pause again, exactly as in room-pause.sql (the live copy had a typo in one line).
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
