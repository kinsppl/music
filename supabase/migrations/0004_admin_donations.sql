begin;
create function public.telegram_admin(p_actor text,p_action text,p_slug text,p_value text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare sid uuid; result jsonb;
begin
 if p_action='open' then
  insert into public.sessions(slug,venue,status,submissions_open) values(p_slug,coalesce(p_value,'Kinsmusic'),'open',true)
  on conflict(slug) do update set status='open',submissions_open=true returning id into sid;
 elsif p_action in ('close','pause_requests','resume_requests','status') then
  select id into sid from public.sessions where slug=p_slug for update;
  if sid is null then raise exception 'session not found'; end if;
  if p_action='close' then update public.sessions set status='closed',submissions_open=false where id=sid; delete from private.playback_leases where session_id=sid;
  elsif p_action='pause_requests' then update public.sessions set submissions_open=false where id=sid;
  elsif p_action='resume_requests' then update public.sessions set submissions_open=true where id=sid and status='open';
  end if;
 else raise exception 'unsupported action'; end if;
 insert into private.admin_actions(actor,action,target_id) values(p_actor,p_action,sid);
 select jsonb_build_object('slug',s.slug,'status',s.status,'submissions_open',s.submissions_open,'queued',(select count(*) from public.song_requests where session_id=s.id and status='queued')) into result from public.sessions s where s.id=sid;
 return result;
end $$;
revoke all on function public.telegram_admin(text,text,text,text) from public,anon,authenticated;
grant execute on function public.telegram_admin(text,text,text,text) to service_role;
create function public.record_donation(p_checkout text,p_intent text,p_amount integer,p_currency text,p_event text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 insert into private.webhook_events(provider,event_id) values('stripe',p_event) on conflict do nothing;
 if not found then return false; end if;
 insert into private.payments(kind,stripe_checkout_id,stripe_payment_intent,amount_cents,currency,status)
 values('donation',p_checkout,p_intent,p_amount,p_currency,'paid') on conflict(stripe_checkout_id) do nothing;
 return true;
end $$;
revoke all on function public.record_donation(text,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.record_donation(text,text,integer,text,text) to service_role;
commit;
