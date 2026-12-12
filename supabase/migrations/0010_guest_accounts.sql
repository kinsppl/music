begin;
create function public.submit_account_song(p_slug text,p_video_id text,p_title text,p_channel text,p_duration integer,p_thumbnail text,p_guest_hash text,p_user uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare rid uuid;
begin
 if p_user is not null and not exists(select 1 from auth.users where id=p_user) then raise exception 'invalid account'; end if;
 rid:=public.submit_song(p_slug,p_video_id,p_title,p_channel,p_duration,p_thumbnail,p_guest_hash);
 if p_user is not null then update private.request_owners set user_id=p_user where request_id=rid; end if;
 return rid;
end $$;
revoke all on function public.submit_account_song(text,text,text,text,integer,text,text,uuid) from public,anon,authenticated;
grant execute on function public.submit_account_song(text,text,text,text,integer,text,text,uuid) to service_role;
commit;
