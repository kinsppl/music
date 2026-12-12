begin;
create function public.reserve_youtube_units(p_units integer,p_budget integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer; d date := (now() at time zone 'America/Los_Angeles')::date;
begin
 if p_units not in (1,100) or p_budget<p_units then return false; end if;
 insert into private.api_usage(day,operation,count) values(d,'youtube_units',p_units)
 on conflict(day,operation) do update set count=private.api_usage.count+p_units where private.api_usage.count<=p_budget-p_units returning count into n;
 return n is not null;
end $$;
revoke all on function public.reserve_youtube_units(integer,integer) from public,anon,authenticated;
grant execute on function public.reserve_youtube_units(integer,integer) to service_role;
commit;
