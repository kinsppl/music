begin;
create function public.submit_campaign(p_name text,p_email text,p_destination text,p_banner text)
returns uuid language plpgsql security definer set search_path='' as $$
declare aid uuid; cid uuid;
begin
 if char_length(p_name) not between 1 and 120 or char_length(p_email) not between 3 and 254 or p_destination !~ '^https://' or p_banner !~ '^[a-zA-Z0-9/_-]+\.(png|jpg|webp)$' then raise exception 'invalid campaign'; end if;
 insert into private.advertisers(business_name,email,website_url) values(p_name,p_email,p_destination) returning id into aid;
 insert into private.campaigns(advertiser_id,banner_path,destination_url) values(aid,p_banner,p_destination) returning id into cid;
 return cid;
end $$;
revoke all on function public.submit_campaign(text,text,text,text) from public,anon,authenticated;
grant execute on function public.submit_campaign(text,text,text,text) to service_role;
commit;
