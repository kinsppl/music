-- Privacy clean-up for Kinsmusic. Run once in the Supabase SQL editor.
-- 1) purge_old_youtube_data: every day the server deletes finished song requests older than 30 days
--    (YouTube title, channel, picture, and the guest's note with them), and marks auto songs whose
--    YouTube details are older than 30 days to be looked up again, as YouTube's policies require.
-- 2) admin_erase_request: the admin "Delete data" button in History deletes one request and its
--    message, for a guest who asks by email.

create or replace function kinsmusic.purge_old_youtube_data()
returns jsonb language plpgsql security definer set search_path = kinsmusic, kinsmusic_private, public as $$
declare old_ids uuid[]; deleted int := 0; refreshed int := 0;
begin
  select coalesce(array_agg(id), '{}') into old_ids from kinsmusic.song_requests
   where status not in ('queued','playing')
     and coalesce(finished_at, started_at, created_at) < now() - interval '30 days';
  if array_length(old_ids, 1) > 0 then
    delete from kinsmusic_private.voice_announcements where queue_id = any(old_ids);
    delete from kinsmusic.song_requests where id = any(old_ids);
    get diagnostics deleted = row_count;
  end if;
  update kinsmusic.default_songs
     set title = null, channel_title = '', duration_seconds = null, thumbnail_url = null, status = 'pending', checked_at = null
   where status = 'ready' and coalesce(checked_at, 'epoch'::timestamptz) < now() - interval '30 days';
  get diagnostics refreshed = row_count;
  return jsonb_build_object('deleted_requests', deleted, 'auto_songs_to_refresh', refreshed);
end $$;

create or replace function kinsmusic.admin_erase_request(p_id uuid)
returns jsonb language plpgsql security definer set search_path = kinsmusic, kinsmusic_private, public as $$
declare st text;
begin
  select status into st from kinsmusic.song_requests where id = p_id;
  if st is null then return jsonb_build_object('erased', false, 'reason', 'not found'); end if;
  if st = 'playing' then raise exception 'Skip the song first, then delete its data'; end if;
  delete from kinsmusic_private.voice_announcements where queue_id = p_id;
  delete from kinsmusic.song_requests where id = p_id;
  return jsonb_build_object('erased', true);
end $$;

revoke all on function kinsmusic.purge_old_youtube_data() from public, anon, authenticated;
revoke all on function kinsmusic.admin_erase_request(uuid) from public, anon, authenticated;
grant execute on function kinsmusic.purge_old_youtube_data() to service_role;
grant execute on function kinsmusic.admin_erase_request(uuid) to service_role;
