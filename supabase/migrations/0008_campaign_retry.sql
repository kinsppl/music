begin;
create or replace function public.approve_campaign(p_id uuid,p_amount integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c private.campaigns; a private.advertisers;
begin
 if p_amount not between 100 and 1000000 then raise exception 'invalid amount'; end if;
 select * into c from private.campaigns where id=p_id for update;
 if not found then raise exception 'campaign not available'; end if;
 if c.status='submitted' then
 update private.campaigns set status='approved',amount_cents=p_amount where id=p_id returning * into c;
 elsif c.status<>'approved' or c.amount_cents is distinct from p_amount then raise exception 'campaign not available';
 end if;
 select * into a from private.advertisers where id=c.advertiser_id;
 return jsonb_build_object('id',c.id,'amount_cents',c.amount_cents,'email',a.email);
end $$;
commit;
