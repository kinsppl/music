begin;
create function public.reserve_api_quota(p_operation text,p_limit integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if p_operation not in ('youtube_search','youtube_video') or p_limit<1 then raise exception 'invalid quota'; end if;
 insert into private.api_usage(day,operation,count) values ((now() at time zone 'America/Los_Angeles')::date,p_operation,1)
 on conflict(day,operation) do update set count=private.api_usage.count+1 where private.api_usage.count<p_limit returning count into n;
 return n is not null;
end $$;
create function public.submit_song(p_slug text,p_video_id text,p_title text,p_channel text,p_duration integer,p_thumbnail text,p_guest_hash text)
returns uuid language plpgsql security definer set search_path='' as $$
declare sid uuid; rid uuid;
begin
 select id into sid from public.sessions where slug=p_slug and status='open' and submissions_open for update;
 if sid is null then raise exception 'submissions closed' using errcode='P0001'; end if;
 if p_guest_hash is null or p_guest_hash !~ '^[a-f0-9]{64}$' then raise exception 'invalid guest'; end if;
 if (select count(*) from public.song_requests where session_id=sid and status in ('queued','playing')) >=200 then raise exception 'queue full' using errcode='P0001'; end if;
 if (select count(*) from private.request_owners o join public.song_requests r on r.id=o.request_id where r.session_id=sid and o.guest_key_hash=p_guest_hash and r.created_at>now()-interval '1 minute')>=3 then raise exception 'rate limited' using errcode='P0001'; end if;
 insert into public.song_requests(session_id,video_id,title,channel_title,duration_seconds,thumbnail_url) values(sid,p_video_id,p_title,p_channel,p_duration,p_thumbnail) returning id into rid;
 insert into private.request_owners(request_id,guest_key_hash) values(rid,p_guest_hash);
 return rid;
end $$;
revoke all on function public.reserve_api_quota(text,integer),public.submit_song(text,text,text,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.reserve_api_quota(text,integer),public.submit_song(text,text,text,text,integer,text,text) to service_role;
commit;
