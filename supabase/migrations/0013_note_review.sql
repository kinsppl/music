begin;
create function public.pending_song_notes(p_slug text) returns jsonb language sql security definer set search_path='' as $$
select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select r.id,r.title,o.note from public.song_requests r join private.request_owners o on o.request_id=r.id join public.sessions s on s.id=r.session_id where s.slug=p_slug and r.status='queued' and o.note is not null and r.public_note is null limit 15) x;
$$;
revoke all on function public.pending_song_notes(text) from public,anon,authenticated;
grant execute on function public.pending_song_notes(text) to service_role;
commit;
