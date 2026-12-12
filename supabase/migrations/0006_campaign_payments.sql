begin;
create function public.approve_campaign(p_id uuid,p_amount integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c private.campaigns; a private.advertisers;
begin
 if p_amount not between 100 and 1000000 then raise exception 'invalid amount'; end if;
 update private.campaigns set status='approved',amount_cents=p_amount where id=p_id and status='submitted' returning * into c;
 if not found then raise exception 'campaign not available'; end if;
 select * into a from private.advertisers where id=c.advertiser_id;
 return jsonb_build_object('id',c.id,'amount_cents',c.amount_cents,'email',a.email);
end $$;
create function public.record_campaign_payment(p_campaign uuid,p_checkout text,p_intent text,p_amount integer,p_currency text,p_event text)
returns boolean language plpgsql security definer set search_path='' as $$
declare c private.campaigns;
begin
 select * into c from private.campaigns where id=p_campaign for update;
 if not found or c.amount_cents is distinct from p_amount or p_currency<>'cad' then raise exception 'invalid payment'; end if;
 insert into private.webhook_events(provider,event_id) values('stripe',p_event) on conflict do nothing;
 if not found then return false; end if;
 insert into private.payments(kind,campaign_id,stripe_checkout_id,stripe_payment_intent,amount_cents,currency,status) values('advertising',p_campaign,p_checkout,p_intent,p_amount,p_currency,'paid') on conflict(stripe_checkout_id) do nothing;
 if c.status='approved' then update private.campaigns set status='paid' where id=p_campaign; end if;
 return true;
end $$;
create function public.publish_campaign(p_id uuid,p_days integer,p_storage_base text)
returns uuid language plpgsql security definer set search_path='' as $$
declare c private.campaigns; a private.advertisers;
begin
 if p_days not between 1 and 365 then raise exception 'invalid duration'; end if;
 select * into c from private.campaigns where id=p_id and status='paid' for update;
 if not found then raise exception 'paid campaign required'; end if;
 select * into a from private.advertisers where id=c.advertiser_id;
 insert into public.published_ads(id,session_id,business_name,banner_url,destination_url,starts_at,ends_at) values(c.id,c.session_id,a.business_name,p_storage_base||'/'||c.banner_path,c.destination_url,now(),now()+make_interval(days=>p_days));
 update private.campaigns set status='published',starts_at=now(),ends_at=now()+make_interval(days=>p_days) where id=p_id;
 return p_id;
end $$;
revoke all on function public.approve_campaign(uuid,integer),public.record_campaign_payment(uuid,text,text,integer,text,text),public.publish_campaign(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.approve_campaign(uuid,integer),public.record_campaign_payment(uuid,text,text,integer,text,text),public.publish_campaign(uuid,integer,text) to service_role;
commit;
