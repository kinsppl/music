begin;
create function public.music_analytics() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('played',(select count(*) from public.song_requests where status='played'),'partners',(select count(distinct c.advertiser_id) from private.campaigns c join public.published_ads a on a.id=c.id where a.enabled and now()>=a.starts_at and now()<a.ends_at));
$$;
revoke all on function public.music_analytics() from public;
grant execute on function public.music_analytics() to anon,authenticated,service_role;
commit;
