-- SQL 4: a guest can change the voice message on their own waiting song. The new words go back to the check
-- (the checked copy is cleared), so nothing plays before it is approved again. Run once in the Supabase SQL editor.
create or replace function kinsmusic.add_late_note(p_request uuid, p_device text, p_hash text, p_note text)
returns text language plpgsql security definer set search_path='' as $$
declare t text;
begin
 if char_length(coalesce(trim(p_note), '')) not between 1 and 100 then raise exception 'note length'; end if;
 update kinsmusic_private.request_owners o set note = trim(p_note)
  from kinsmusic.song_requests r
  where o.request_id = p_request and r.id = o.request_id and r.status = 'queued'
   and (o.device_hash = p_device or o.guest_key_hash = p_hash)
  returning r.title into t;
 if t is not null then update kinsmusic.song_requests set public_note = null where id = p_request; end if;
 return t;
end $$;
revoke all on function kinsmusic.add_late_note(uuid, text, text, text) from public, anon, authenticated;
grant execute on function kinsmusic.add_late_note(uuid, text, text, text) to service_role;
notify pgrst, 'reload schema';
