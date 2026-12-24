-- History buttons and "add a voice message later". Run once in the Supabase SQL editor, before switching on the new server.

-- 1. The admin adds a song from History to the auto songs (or brings it back if it was hidden).
create or replace function kinsmusic.add_default_from_request(p_request uuid)
returns text language plpgsql security definer set search_path='' as $$
declare r record; d record;
begin
 select video_id, title, channel_title, duration_seconds, thumbnail_url into r
  from kinsmusic.song_requests where id = p_request and video_id is not null;
 if not found then return 'not_found'; end if;
 select id, status into d from kinsmusic.default_songs where video_id = r.video_id limit 1;
 if found then
  if d.status = 'ready' then return 'already'; end if;
  update kinsmusic.default_songs set status = 'ready', archived_at = null, title = coalesce(title, r.title),
   channel_title = coalesce(nullif(channel_title, ''), r.channel_title, ''), duration_seconds = coalesce(duration_seconds, r.duration_seconds),
   thumbnail_url = coalesce(thumbnail_url, r.thumbnail_url), checked_at = now() where id = d.id;
  return 'added';
 end if;
 insert into kinsmusic.default_songs(label, query, video_id, title, channel_title, duration_seconds, thumbnail_url, status, checked_at)
  values (r.title, r.title, r.video_id, r.title, coalesce(r.channel_title, ''), r.duration_seconds, r.thumbnail_url, 'ready', now());
 return 'added';
end $$;
revoke all on function kinsmusic.add_default_from_request(uuid) from public, anon, authenticated;
grant execute on function kinsmusic.add_default_from_request(uuid) to service_role;

-- 2. A voice message added later to a song that is still waiting. The phone that asked for the song is
-- remembered (a one-way code of its guest id), so it still works if the phone changes networks.
alter table kinsmusic_private.request_owners add column if not exists device_hash text;

create or replace function kinsmusic.set_request_device(p_request uuid, p_device text)
returns void language sql security definer set search_path='' as $$
 update kinsmusic_private.request_owners set device_hash = p_device where request_id = p_request and device_hash is null;
$$;
revoke all on function kinsmusic.set_request_device(uuid, text) from public, anon, authenticated;
grant execute on function kinsmusic.set_request_device(uuid, text) to service_role;

-- Returns the song's title when the message was added, or null (not this phone's song, already has a message, or no longer waiting).
-- Like every message, it stays private until the admin approves it.
create or replace function kinsmusic.add_late_note(p_request uuid, p_device text, p_hash text, p_note text)
returns text language plpgsql security definer set search_path='' as $$
declare t text;
begin
 if char_length(coalesce(trim(p_note), '')) not between 1 and 100 then raise exception 'note length'; end if;
 update kinsmusic_private.request_owners o set note = trim(p_note)
  from kinsmusic.song_requests r
  where o.request_id = p_request and r.id = o.request_id and r.status = 'queued' and o.note is null and r.public_note is null
   and (o.device_hash = p_device or o.guest_key_hash = p_hash)
  returning r.title into t;
 return t;
end $$;
revoke all on function kinsmusic.add_late_note(uuid, text, text, text) from public, anon, authenticated;
grant execute on function kinsmusic.add_late_note(uuid, text, text, text) to service_role;

notify pgrst, 'reload schema';

-- 3. Delete a hidden auto song for good (only songs that are hidden).
create or replace function kinsmusic.admin_delete_default(p_id integer)
returns boolean language sql security definer set search_path='' as $$
 with d as (delete from kinsmusic.default_songs where id = p_id and status = 'archived' returning 1)
 select exists(select 1 from d);
$$;
revoke all on function kinsmusic.admin_delete_default(integer) from public, anon, authenticated;
grant execute on function kinsmusic.admin_delete_default(integer) to service_role;
notify pgrst, 'reload schema';
