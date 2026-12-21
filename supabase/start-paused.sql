-- Paused by default: nothing plays until the host presses Start queue (the ⋮ on the live card).
-- The ad count starts fresh at every Start, and the queue pauses itself at 8 p.m. Toronto time
-- (the end of the busking permit hours) if it is still playing.
-- Run once in the Supabase SQL editor, after voice-ad.sql. It also pauses the queue once, right away.

alter table kinsmusic.playback_state add column if not exists resumed_at timestamptz;
-- A new room starts paused.
alter table kinsmusic.playback_state alter column paused_at set default now();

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
    -- The voice ad: after every 4 songs since the last ad or since the host pressed Start (whichever is later), a short spoken ad (16 seconds) plays for everyone,
    -- then the queue carries on. It is an announcement row with no video, marked is_default.
    if (select count(*) from kinsmusic.song_requests s
          where s.session_id = sid and s.video_id is not null and s.status in ('played','skipped','playing')
            and s.started_at >= greatest(
                  coalesce((select max(x.started_at) from kinsmusic.song_requests x
                            where x.session_id = sid and x.is_default and x.video_id is null), '-infinity'::timestamptz),
                  coalesce((select ps.resumed_at from kinsmusic.playback_state ps where ps.session_id = sid), '-infinity'::timestamptz))) >= 4 then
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
      -- Start: the ad count starts fresh. The song that carries on counts as the first of the 4.
      update kinsmusic.playback_state set paused_at = null, status = 'playing', revision = revision + 1, updated_at = now(),
          resumed_at = coalesce((select r.started_at from kinsmusic.song_requests r where r.session_id = sid and r.status = 'playing' limit 1), now())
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

-- 8 p.m. in Toronto or later: pause every room that is still playing. Called by the server every 10 minutes.
create or replace function kinsmusic.pause_after_permit_hours()
returns integer language plpgsql security definer set search_path='' as $$
declare r record; n integer := 0;
begin
  if extract(hour from (now() at time zone 'America/Toronto')) < 20 then return 0; end if;
  for r in select s.slug from kinsmusic.sessions s join kinsmusic.playback_state p on p.session_id = s.id
           where s.status = 'open' and p.paused_at is null loop
    perform kinsmusic.room_pause('permit-hours', r.slug, true);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function kinsmusic.pause_after_permit_hours() from public, anon, authenticated;
grant execute on function kinsmusic.pause_after_permit_hours() to service_role;

-- Pause once now, so the queue starts from the default (paused). Same as tapping Pause queue.
select kinsmusic.room_pause('start-paused', s.slug, true)
  from kinsmusic.sessions s join kinsmusic.playback_state p on p.session_id = s.id
  where s.status = 'open' and p.paused_at is null;

-- The dashboard's "Songs requested & played live to date": count only songs guests asked for,
-- not the auto songs and ads the clock played by itself.
create or replace function kinsmusic.music_analytics() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('played',(select count(*) from kinsmusic.song_requests where status='played' and not is_default),'partners',(select count(distinct c.advertiser_id) from kinsmusic_private.campaigns c join kinsmusic.published_ads a on a.id=c.id where a.enabled and now()>=a.starts_at and now()<a.ends_at));
$$;
revoke all on function kinsmusic.music_analytics() from public;
grant execute on function kinsmusic.music_analytics() to anon,authenticated,service_role;
