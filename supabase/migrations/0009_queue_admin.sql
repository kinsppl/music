begin;
alter table public.song_requests add column priority_rank bigint not null default 0;
create or replace function public.advance_queue(p_session uuid,p_controller uuid,p_revision bigint,p_finished uuid,p_outcome text default 'played')
returns public.playback_state language plpgsql security definer set search_path='' as $$
declare st public.playback_state; nxt uuid;
begin
  if p_outcome not in ('played','skipped','failed') then raise exception 'invalid outcome'; end if;
  perform 1 from public.sessions where id=p_session and status='open' for update;
  if not found then raise exception 'session unavailable'; end if;
  perform 1 from private.playback_leases where session_id=p_session and controller_id=p_controller and expires_at>now() for update;
  if not found then raise exception 'controller lease unavailable'; end if;
  insert into public.playback_state(session_id) values(p_session) on conflict do nothing;
  select * into st from public.playback_state where session_id=p_session for update;
  if st.revision<>p_revision or st.current_request_id is distinct from p_finished then raise exception 'stale playback event'; end if;
  if p_finished is not null then
    update public.song_requests set status=p_outcome,finished_at=now() where session_id=p_session and id=p_finished and status='playing';
    if not found then raise exception 'current song unavailable'; end if;
  end if;
  select id into nxt from public.song_requests where session_id=p_session and status='queued' order by priority_rank desc, position limit 1 for update;
  if nxt is not null then update public.song_requests set status='playing',started_at=now() where id=nxt; end if;
  update public.playback_state set current_request_id=nxt,status=case when nxt is null then 'idle' else 'loading' end,revision=revision+1,updated_at=now() where session_id=p_session returning * into st;
  return st;
end $$;

create function public.admin_queue(p_actor text,p_slug text,p_action text,p_request uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare sid uuid; st public.playback_state; nxt uuid; result jsonb;
begin
 select id into sid from public.sessions where slug=p_slug and status='open' for update;
 if sid is null then raise exception 'open session required'; end if;
 if p_action='remove' then
 update public.song_requests set status='removed',finished_at=now() where id=p_request and session_id=sid and status='queued';
 if not found then raise exception 'queued request required'; end if;
 elsif p_action='promote' then
 update public.song_requests set priority_rank=coalesce((select max(priority_rank) from public.song_requests where session_id=sid),0)+1 where id=p_request and session_id=sid and status='queued';
 if not found then raise exception 'queued request required'; end if;
 elsif p_action='skip' then
 select * into st from public.playback_state where session_id=sid for update;
 if st.current_request_id is null then raise exception 'no current song'; end if;
 update public.song_requests set status='skipped',finished_at=now() where id=st.current_request_id;
 select id into nxt from public.song_requests where session_id=sid and status='queued' order by priority_rank desc,position limit 1 for update;
 if nxt is not null then update public.song_requests set status='playing',started_at=now() where id=nxt; end if;
 update public.playback_state set current_request_id=nxt,status=case when nxt is null then 'idle' else 'loading' end,revision=revision+1,updated_at=now() where session_id=sid;
 elsif p_action<>'queue' then raise exception 'invalid action';
 end if;
 insert into private.admin_actions(actor,action,target_id) values(p_actor,p_action,coalesce(p_request,sid));
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into result from (select id,title,status from public.song_requests where session_id=sid and status in ('queued','playing') order by (status='playing') desc,priority_rank desc,position limit 15) q;
 return result;
end $$;
revoke all on function public.admin_queue(text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.admin_queue(text,text,text,uuid) to service_role;
commit;
