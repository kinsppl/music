-- Fix: the auto songs went back to the start of the list after every voice ad, so only the
-- first 4 songs repeated. The voice ad is saved as an auto row with no video, and it was taken
-- as "the last auto song". Now the last auto song is the last one with a video.
-- Run once in the Supabase SQL editor.

create or replace function kinsmusic.next_default_song(p_session uuid)
returns integer language plpgsql stable security definer set search_path='' as $$
declare day text := (now() at time zone 'America/Toronto')::date::text; last_video text; pick integer;
begin
  select video_id into last_video from kinsmusic.song_requests
   where session_id = p_session and is_default and video_id is not null order by started_at desc nulls last limit 1;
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
   where session_id = p_session and is_default and video_id is not null order by started_at desc nulls last limit 1;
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
