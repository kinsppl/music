begin;
alter table public.song_requests add column public_note text check(char_length(public_note)<=100);
create function public.submit_noted_song(p_slug text,p_video_id text,p_title text,p_channel text,p_duration integer,p_thumbnail text,p_guest_hash text,p_user uuid,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare rid uuid;
begin
 if char_length(coalesce(p_note,''))>100 then raise exception 'note too long'; end if;
 rid:=public.submit_account_song(p_slug,p_video_id,p_title,p_channel,p_duration,p_thumbnail,p_guest_hash,p_user);
 -- Notes are private until reviewed by the administrator.
 update private.request_owners set note=nullif(trim(p_note),'') where request_id=rid;
 return rid;
end $$;
create function public.review_song_note(p_request uuid,p_approve boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.song_requests s set public_note=case when p_approve then o.note else null end from private.request_owners o where s.id=p_request and o.request_id=s.id;
 return found;
end $$;
revoke all on function public.submit_noted_song(text,text,text,text,integer,text,text,uuid,text),public.review_song_note(uuid,boolean) from public,anon,authenticated;
grant execute on function public.submit_noted_song(text,text,text,text,integer,text,text,uuid,text),public.review_song_note(uuid,boolean) to service_role;
commit;
