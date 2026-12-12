begin;
alter table private.request_owners add column priority_used boolean not null default false;
create function public.guest_promote(p_slug text,p_request uuid,p_hash text) returns boolean language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 select id into sid from public.sessions where slug=p_slug and status='open' for update;
 if sid is null then raise exception 'session unavailable'; end if;
 update private.request_owners o set priority_used=true from public.song_requests r where o.request_id=p_request and r.id=o.request_id and r.session_id=sid and r.status='queued' and o.guest_key_hash=p_hash and not o.priority_used;
 if not found then raise exception 'priority unavailable'; end if;
 update public.song_requests set priority_rank=greatest(priority_rank,1) where id=p_request;
 return true;
end $$;
revoke all on function public.guest_promote(text,uuid,text) from public,anon,authenticated;
grant execute on function public.guest_promote(text,uuid,text) to service_role;
commit;