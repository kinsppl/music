begin;
create function public.host_playback(p_user uuid,p_session uuid,p_controller uuid,p_action text,p_revision bigint default null,p_finished uuid default null,p_outcome text default 'played')
returns public.playback_state language plpgsql security definer set search_path='' as $$
declare st public.playback_state; held private.playback_leases;
begin
 if not exists(select 1 from private.hosts where user_id=p_user) then raise exception 'host required' using errcode='42501'; end if;
 perform 1 from public.sessions where id=p_session and status='open' for update;
 if not found then raise exception 'session unavailable'; end if;
 if p_controller is null then raise exception 'controller required'; end if;
 select * into held from private.playback_leases where session_id=p_session for update;
 if p_action='claim' then
   if held.expires_at>now() and held.controller_id<>p_controller then raise exception 'controller already active'; end if;
   insert into private.playback_leases values(p_session,p_controller,now()+interval '45 seconds')
   on conflict(session_id) do update set controller_id=excluded.controller_id,expires_at=excluded.expires_at;
 elsif p_action in ('heartbeat','advance','playing','paused','blocked','release') then
   if held.controller_id is distinct from p_controller or held.expires_at is null or held.expires_at<=now() then raise exception 'controller lease unavailable'; end if;
   if p_action='advance' then
      if p_revision is null then raise exception 'revision required'; end if;
      return public.advance_queue(p_session,p_controller,p_revision,p_finished,p_outcome);
   elsif p_action='heartbeat' then
      update private.playback_leases set expires_at=now()+interval '45 seconds' where session_id=p_session;
   elsif p_action='release' then
      delete from private.playback_leases where session_id=p_session;
      update public.playback_state set status='offline',updated_at=now() where session_id=p_session;
   else
      update public.playback_state set status=p_action,updated_at=now() where session_id=p_session and revision=p_revision and current_request_id=p_finished;
      if not found then raise exception 'stale playback event'; end if;
   end if;
 else raise exception 'invalid action';
 end if;
 insert into public.playback_state(session_id) values(p_session) on conflict do nothing;
 select * into st from public.playback_state where session_id=p_session;
 return st;
end $$;
revoke all on function public.host_playback(uuid,uuid,uuid,text,bigint,uuid,text) from public,anon,authenticated;
grant execute on function public.host_playback(uuid,uuid,uuid,text,bigint,uuid,text) to service_role;
commit;
