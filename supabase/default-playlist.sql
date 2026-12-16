-- Default playlist: when nobody has requested a song, the radio plays these songs in a loop.
-- A request plays as soon as the song that is playing now ends, then the defaults carry on.
-- Run in the Supabase SQL editor. Safe to run again. It includes everything the radio clock needs.

-- How long a song holds the radio: its length, plus 8 seconds for a voice message read before it.
create or replace function kinsmusic.radio_slot(p_video text, p_duration integer, p_note text)
returns integer language sql immutable set search_path='' as $$
  select case
    when p_video is null then coalesce(p_duration, 20)
    else coalesce(p_duration, 240) + case when nullif(btrim(coalesce(p_note,'')),'') is null then 0 else 8 end
  end
$$;
grant execute on function kinsmusic.radio_slot(text, integer, text) to anon, authenticated, service_role;

create table if not exists kinsmusic.default_songs (
  id serial primary key,
  label text not null,                       -- the file name from the Drive folder
  query text not null,                       -- what to search on YouTube when no video is pinned
  video_id text check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text,
  channel_title text not null default '',
  duration_seconds integer check (duration_seconds > 0),
  thumbnail_url text,
  status text not null default 'pending' check (status in ('pending','ready','missing')),
  checked_at timestamptz
);
alter table kinsmusic.default_songs enable row level security;
revoke all on kinsmusic.default_songs from public, anon, authenticated;
grant select, update on kinsmusic.default_songs to service_role;

alter table kinsmusic.song_requests add column if not exists is_default boolean not null default false;

-- Load the list once. Pinned videos were found by hand; the others are searched by the server.
insert into kinsmusic.default_songs(label, query, video_id)
select * from (values
  ('King Of Hearts (DOXOLOGY Remix) - Brandon Lake', 'King Of Hearts DOXOLOGY Remix Brandon Lake', null),
  ('Show Must Go On - Bryan Chase', 'Bryan Chase pH-1 Show Must Go On', 'IVgeSehNAr8'),
  ('Easier (feat. glasscat)', 'ETANG Easier feat. glasscat', 'pQEWAgwuRR8'),
  ('Yahweh se manifestă', 'Yahweh se manifestă Oasis Ministry', null),
  ('You Are My Strength - Julie True', 'Julie True You Are My Strength', null),
  ('Pray With Jesus - Soaking worship instrumental', 'PRAY WITH JESUS Soaking worship instrumental Prayer and Devotional', 'EY0S3USyqio'),
  ('In Jesus Name (God of Possible) (Von MarkS Remix) - Katy Nichole', 'In Jesus Name God of Possible Von MarkS Remix', null),
  ('I Speak Jesus - Charity Gayle', 'Charity Gayle I Speak Jesus', 'PcmqSfr1ENY'),
  ('ASAP Preach - Yeshua w Brett Raio', 'ASAP Preach Yeshua Brett Raio', '8Q-eK_madnc'),
  ('Sogyeokdong - IU x Seo Taiji', 'IU Sogyeokdong Seo Taiji', null),
  ('You Say (TETRA Remix by Lauren Daigle) - God''s Nation', 'Lauren Daigle You Say TETRA Remix', null),
  ('Holy Forever (Gui Brazil & Anonella Castillo Remix) - Bethel Music', 'Holy Forever Gui Brazil Remix', 'qbGM_syZqNw'),
  ('YAHWEH ELOHIM', 'YAHWEH ELOHIM worship song', null),
  ('King Of Kings (EDM Remix by The Uprising) - God''s Nation', 'King Of Kings EDM Remix The Uprising', null),
  ('Such A Fire - Chris Howland', 'Chris Howland Such A Fire', '0EYM79g_L6Q'),
  ('I Surrender - TRTLE', 'TRTLE I Surrender', '_oataD41Q84'),
  ('Pinball - Rescene', 'RESCENE Pinball', 'oP-WPpwBz80'),
  ('North Star', 'North Star Christian song', null),
  ('Oasis Ministry - Yahweh se manifestă - Drill Remix by Jinside', 'Oasis Ministry Yahweh se manifestă Drill Remix by Jinside', null),
  ('King of Kings - Hillsong Worship', 'Hillsong Worship King Of Kings', 'TL_3CPWXwcQ'),
  ('Oceans (The Uprising Remix) - Hillsong Worship', 'Oceans The Uprising Remix Hillsong', null)
) as v(label, query, video_id)
where not exists (select 1 from kinsmusic.default_songs);

-- The server saves what it found on YouTube (title, length) for one default song.
create or replace function kinsmusic.save_default_song(p_id integer, p_video text, p_title text, p_channel text, p_duration integer, p_thumbnail text)
returns void language sql security definer set search_path='' as $$
  update kinsmusic.default_songs
     set video_id = coalesce(p_video, video_id), title = p_title, channel_title = coalesce(p_channel,''),
         duration_seconds = p_duration, thumbnail_url = p_thumbnail,
         status = case when p_video is null and video_id is null then 'missing' when p_duration is null then 'missing' else 'ready' end,
         checked_at = now()
   where id = p_id
$$;
revoke all on function kinsmusic.save_default_song(integer,text,text,text,integer,text) from public, anon, authenticated;
grant execute on function kinsmusic.save_default_song(integer,text,text,text,integer,text) to service_role;

-- The next default song: the list is shuffled once a day (Toronto time), and the song after the
-- last default that played comes next, so the same song never plays twice in a row.
create or replace function kinsmusic.next_default_song(p_session uuid)
returns integer language plpgsql stable security definer set search_path='' as $$
declare day text := (now() at time zone 'America/Toronto')::date::text; last_video text; pick integer;
begin
  select video_id into last_video from kinsmusic.song_requests
   where session_id = p_session and is_default order by started_at desc nulls last limit 1;
  with ranked as (
    select id, video_id, row_number() over (order by md5(day || video_id)) as n
      from kinsmusic.default_songs where status = 'ready'
  ), last_n as (select n from ranked where video_id = last_video)
  select id into pick from ranked
   order by (n <= coalesce((select n from last_n), 0)), n
   limit 1;
  return pick;
end $$;
revoke all on function kinsmusic.next_default_song(uuid) from public, anon, authenticated;

-- The default songs coming up next, in the order they will play, for the queue on screen.
-- The song playing now is left out (it is already in the queue as Playing).
create or replace function kinsmusic.upcoming_defaults(p_session uuid, p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare day text := (now() at time zone 'America/Toronto')::date::text; last_video text; result jsonb;
begin
  select video_id into last_video from kinsmusic.song_requests
   where session_id = p_session and is_default order by started_at desc nulls last limit 1;
  with ranked as (
    select id, video_id, coalesce(title, label) as title, channel_title, duration_seconds, thumbnail_url,
           row_number() over (order by md5(day || video_id)) as n
      from kinsmusic.default_songs where status = 'ready'
  ), last_n as (select n from ranked where video_id = last_video)
  select coalesce(jsonb_agg(jsonb_build_object('id', 'default-' || id, 'video_id', video_id, 'title', title, 'channel_title', channel_title,
           'duration_seconds', duration_seconds, 'thumbnail_url', thumbnail_url, 'status', 'default') order by ord), '[]'::jsonb)
    into result
    from (select r.*, row_number() over (order by (r.n <= coalesce((select n from last_n), 0)), r.n) as ord
            from ranked r where r.video_id is distinct from last_video) x
   where ord <= greatest(1, least(p_limit, 50));
  return result;
end $$;
revoke all on function kinsmusic.upcoming_defaults(uuid, integer) from public, anon, authenticated;
grant execute on function kinsmusic.upcoming_defaults(uuid, integer) to service_role;


-- The radio clock, now with the default playlist. Same as shared-radio.sql, plus: when nothing is
-- queued, start the next default song right when the last song ended.
-- The host's pause: set while the whole room is paused (from Telegram).
alter table kinsmusic.playback_state add column if not exists paused_at timestamptz;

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
