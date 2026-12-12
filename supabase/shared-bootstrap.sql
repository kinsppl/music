-- 0001_foundation
-- Kinsmusic foundation. All mutations go through the trusted backend.
begin;
create schema if not exists private;
revoke all on schema kinsmusic_private from public, anon, authenticated;
create table kinsmusic.sessions (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{3,80}$'),
  venue text not null,
  status text not null default 'closed' check (status in ('open','closed')),
  submissions_open boolean not null default false,
  created_at timestamptz not null default now()
);
create table kinsmusic_private.hosts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table kinsmusic.song_requests (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references kinsmusic.sessions(id) on delete cascade,
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null check (char_length(title) between 1 and 300),
  channel_title text not null default '',
  duration_seconds integer check (duration_seconds > 0),
  thumbnail_url text,
  position bigint generated always as identity,
  status text not null default 'queued' check (status in ('queued','playing','played','skipped','failed','removed')),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  unique (session_id, id)
);
create unique index one_active_video on kinsmusic.song_requests(session_id,video_id) where status in ('queued','playing');
create unique index one_playing_song on kinsmusic.song_requests(session_id) where status='playing';
create index queue_order on kinsmusic.song_requests(session_id,status,position);
create table kinsmusic_private.request_owners (
  request_id uuid primary key references kinsmusic.song_requests(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  guest_key_hash text,
  note text check (char_length(note) <= 500)
);
create table kinsmusic.playback_state (
  session_id uuid primary key references kinsmusic.sessions(id) on delete cascade,
  current_request_id uuid,
  status text not null default 'idle' check (status in ('idle','loading','playing','paused','blocked','offline')),
  revision bigint not null default 0,
  updated_at timestamptz not null default now(),
  foreign key (session_id,current_request_id) references kinsmusic.song_requests(session_id,id)
);
create table kinsmusic_private.playback_leases (
  session_id uuid primary key references kinsmusic.sessions(id) on delete cascade,
  controller_id uuid not null,
  expires_at timestamptz not null
);
create table kinsmusic_private.advertisers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  business_name text not null,
  email text not null,
  website_url text,
  created_at timestamptz not null default now()
);
create table kinsmusic_private.campaigns (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null references kinsmusic_private.advertisers(id),
  session_id uuid references kinsmusic.sessions(id),
  banner_path text not null,
  destination_url text not null,
  status text not null default 'submitted' check (status in ('submitted','approved','rejected','paid','published','suspended','expired')),
  amount_cents integer check (amount_cents > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create table kinsmusic.published_ads (
  id uuid primary key references kinsmusic_private.campaigns(id) on delete cascade,
  session_id uuid references kinsmusic.sessions(id),
  business_name text not null,
  banner_url text not null,
  destination_url text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  enabled boolean not null default true
);
create table kinsmusic_private.payments (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('donation','advertising')),
  campaign_id uuid references kinsmusic_private.campaigns(id),
  user_id uuid references auth.users(id) on delete set null,
  stripe_checkout_id text unique,
  stripe_payment_intent text unique,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'cad' check (currency ~ '^[a-z]{3}$'),
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded','partially_refunded')),
  created_at timestamptz not null default now(),
  check ((kind='advertising') = (campaign_id is not null))
);
create table kinsmusic_private.webhook_events (
  provider text not null check (provider in ('stripe','telegram')),
  event_id text not null,
  processed_at timestamptz not null default now(),
  primary key (provider,event_id)
);
create table kinsmusic_private.admin_actions (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  target_id uuid,
  created_at timestamptz not null default now()
);
create table kinsmusic_private.api_usage (
  day date not null,
  operation text not null,
  count integer not null default 0 check (count >= 0),
  primary key(day,operation)
);
alter table kinsmusic.sessions enable row level security;
alter table kinsmusic.song_requests enable row level security;
alter table kinsmusic.playback_state enable row level security;
alter table kinsmusic.published_ads enable row level security;
revoke all on kinsmusic.sessions,kinsmusic.song_requests,kinsmusic.playback_state,kinsmusic.published_ads from anon,authenticated;
grant select on kinsmusic.sessions,kinsmusic.song_requests,kinsmusic.playback_state,kinsmusic.published_ads to anon,authenticated;
grant all on kinsmusic.sessions,kinsmusic.song_requests,kinsmusic.playback_state,kinsmusic.published_ads to service_role;
create policy read_open_sessions on kinsmusic.sessions for select to anon,authenticated using (status='open');
create policy read_live_queue on kinsmusic.song_requests for select to anon,authenticated using (status in ('queued','playing','played') and exists(select 1 from kinsmusic.sessions s where s.id=session_id and s.status='open'));
create policy read_live_state on kinsmusic.playback_state for select to anon,authenticated using (exists(select 1 from kinsmusic.sessions s where s.id=session_id and s.status='open'));
create policy read_active_ads on kinsmusic.published_ads for select to anon,authenticated using (enabled and now() >= starts_at and now() < ends_at and (session_id is null or exists(select 1 from kinsmusic.sessions s where s.id=session_id and s.status='open')));
do $$ declare t text; begin
  foreach t in array array['hosts','request_owners','playback_leases','advertisers','campaigns','payments','webhook_events','admin_actions','api_usage'] loop
    execute format('alter table kinsmusic_private.%I enable row level security',t);
  end loop;
end $$;
grant usage on schema kinsmusic_private to service_role;
grant all on all tables in schema kinsmusic_private to service_role;
grant usage, select on all sequences in schema kinsmusic_private,kinsmusic to service_role;
create function kinsmusic.advance_queue(p_session uuid,p_controller uuid,p_revision bigint,p_finished uuid,p_outcome text default 'played')
returns kinsmusic.playback_state language plpgsql security definer set search_path='' as $$
declare st kinsmusic.playback_state; nxt uuid;
begin
  if p_outcome not in ('played','skipped','failed') then raise exception 'invalid outcome'; end if;
  perform 1 from kinsmusic.sessions where id=p_session and status='open' for update;
  if not found then raise exception 'session unavailable'; end if;
  perform 1 from kinsmusic_private.playback_leases where session_id=p_session and controller_id=p_controller and expires_at>now() for update;
  if not found then raise exception 'controller lease unavailable'; end if;
  insert into kinsmusic.playback_state(session_id) values(p_session) on conflict do nothing;
  select * into st from kinsmusic.playback_state where session_id=p_session for update;
  if st.revision<>p_revision or st.current_request_id is distinct from p_finished then raise exception 'stale playback event'; end if;
  if p_finished is not null then
    update kinsmusic.song_requests set status=p_outcome,finished_at=now() where session_id=p_session and id=p_finished and status='playing';
    if not found then raise exception 'current song unavailable'; end if;
  end if;
  select id into nxt from kinsmusic.song_requests where session_id=p_session and status='queued' order by position limit 1 for update;
  if nxt is not null then update kinsmusic.song_requests set status='playing',started_at=now() where id=nxt; end if;
  update kinsmusic.playback_state set current_request_id=nxt,status=case when nxt is null then 'idle' else 'loading' end,revision=revision+1,updated_at=now() where session_id=p_session returning * into st;
  return st;
end $$;
revoke all on function kinsmusic.advance_queue(uuid,uuid,bigint,uuid,text) from public,anon,authenticated;
grant execute on function kinsmusic.advance_queue(uuid,uuid,bigint,uuid,text) to service_role;
alter publication supabase_realtime add table kinsmusic.sessions,kinsmusic.song_requests,kinsmusic.playback_state,kinsmusic.published_ads;
commit;


-- 0002_music_requests
begin;
create function kinsmusic.reserve_api_quota(p_operation text,p_limit integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if p_operation not in ('youtube_search','youtube_video') or p_limit<1 then raise exception 'invalid quota'; end if;
 insert into kinsmusic_private.api_usage(day,operation,count) values ((now() at time zone 'America/Los_Angeles')::date,p_operation,1)
 on conflict(day,operation) do update set count=kinsmusic_private.api_usage.count+1 where kinsmusic_private.api_usage.count<p_limit returning count into n;
 return n is not null;
end $$;
create function kinsmusic.submit_song(p_slug text,p_video_id text,p_title text,p_channel text,p_duration integer,p_thumbnail text,p_guest_hash text)
returns uuid language plpgsql security definer set search_path='' as $$
declare sid uuid; rid uuid;
begin
 select id into sid from kinsmusic.sessions where slug=p_slug and status='open' and submissions_open for update;
 if sid is null then raise exception 'submissions closed' using errcode='P0001'; end if;
 if p_guest_hash is null or p_guest_hash !~ '^[a-f0-9]{64}$' then raise exception 'invalid guest'; end if;
 if (select count(*) from kinsmusic.song_requests where session_id=sid and status in ('queued','playing')) >=200 then raise exception 'queue full' using errcode='P0001'; end if;
 if (select count(*) from kinsmusic_private.request_owners o join kinsmusic.song_requests r on r.id=o.request_id where r.session_id=sid and o.guest_key_hash=p_guest_hash and r.created_at>now()-interval '1 minute')>=3 then raise exception 'rate limited' using errcode='P0001'; end if;
 insert into kinsmusic.song_requests(session_id,video_id,title,channel_title,duration_seconds,thumbnail_url) values(sid,p_video_id,p_title,p_channel,p_duration,p_thumbnail) returning id into rid;
 insert into kinsmusic_private.request_owners(request_id,guest_key_hash) values(rid,p_guest_hash);
 return rid;
end $$;
revoke all on function kinsmusic.reserve_api_quota(text,integer),kinsmusic.submit_song(text,text,text,text,integer,text,text) from public,anon,authenticated;
grant execute on function kinsmusic.reserve_api_quota(text,integer),kinsmusic.submit_song(text,text,text,text,integer,text,text) to service_role;
commit;


-- 0003_host_playback
begin;
create function kinsmusic.host_playback(p_user uuid,p_session uuid,p_controller uuid,p_action text,p_revision bigint default null,p_finished uuid default null,p_outcome text default 'played')
returns kinsmusic.playback_state language plpgsql security definer set search_path='' as $$
declare st kinsmusic.playback_state; held kinsmusic_private.playback_leases;
begin
 if not exists(select 1 from kinsmusic_private.hosts where user_id=p_user) then raise exception 'host required' using errcode='42501'; end if;
 perform 1 from kinsmusic.sessions where id=p_session and status='open' for update;
 if not found then raise exception 'session unavailable'; end if;
 if p_controller is null then raise exception 'controller required'; end if;
 select * into held from kinsmusic_private.playback_leases where session_id=p_session for update;
 if p_action='claim' then
   if held.expires_at>now() and held.controller_id<>p_controller then raise exception 'controller already active'; end if;
   insert into kinsmusic_private.playback_leases values(p_session,p_controller,now()+interval '45 seconds')
   on conflict(session_id) do update set controller_id=excluded.controller_id,expires_at=excluded.expires_at;
 elsif p_action in ('heartbeat','advance','playing','paused','blocked','release') then
   if held.controller_id is distinct from p_controller or held.expires_at is null or held.expires_at<=now() then raise exception 'controller lease unavailable'; end if;
   if p_action='advance' then
      if p_revision is null then raise exception 'revision required'; end if;
      return kinsmusic.advance_queue(p_session,p_controller,p_revision,p_finished,p_outcome);
   elsif p_action='heartbeat' then
      update kinsmusic_private.playback_leases set expires_at=now()+interval '45 seconds' where session_id=p_session;
   elsif p_action='release' then
      delete from kinsmusic_private.playback_leases where session_id=p_session;
      update kinsmusic.playback_state set status='offline',updated_at=now() where session_id=p_session;
   else
      update kinsmusic.playback_state set status=p_action,updated_at=now() where session_id=p_session and revision=p_revision and current_request_id=p_finished;
      if not found then raise exception 'stale playback event'; end if;
   end if;
 else raise exception 'invalid action';
 end if;
 insert into kinsmusic.playback_state(session_id) values(p_session) on conflict do nothing;
 select * into st from kinsmusic.playback_state where session_id=p_session;
 return st;
end $$;
revoke all on function kinsmusic.host_playback(uuid,uuid,uuid,text,bigint,uuid,text) from public,anon,authenticated;
grant execute on function kinsmusic.host_playback(uuid,uuid,uuid,text,bigint,uuid,text) to service_role;
commit;


-- 0004_admin_donations
begin;
create function kinsmusic.telegram_admin(p_actor text,p_action text,p_slug text,p_value text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare sid uuid; result jsonb;
begin
 if p_action='open' then
  insert into kinsmusic.sessions(slug,venue,status,submissions_open) values(p_slug,coalesce(p_value,'Kinsmusic'),'open',true)
  on conflict(slug) do update set status='open',submissions_open=true returning id into sid;
 elsif p_action in ('close','pause_requests','resume_requests','status') then
  select id into sid from kinsmusic.sessions where slug=p_slug for update;
  if sid is null then raise exception 'session not found'; end if;
  if p_action='close' then update kinsmusic.sessions set status='closed',submissions_open=false where id=sid; delete from kinsmusic_private.playback_leases where session_id=sid;
  elsif p_action='pause_requests' then update kinsmusic.sessions set submissions_open=false where id=sid;
  elsif p_action='resume_requests' then update kinsmusic.sessions set submissions_open=true where id=sid and status='open';
  end if;
 else raise exception 'unsupported action'; end if;
 insert into kinsmusic_private.admin_actions(actor,action,target_id) values(p_actor,p_action,sid);
 select jsonb_build_object('slug',s.slug,'status',s.status,'submissions_open',s.submissions_open,'queued',(select count(*) from kinsmusic.song_requests where session_id=s.id and status='queued')) into result from kinsmusic.sessions s where s.id=sid;
 return result;
end $$;
revoke all on function kinsmusic.telegram_admin(text,text,text,text) from public,anon,authenticated;
grant execute on function kinsmusic.telegram_admin(text,text,text,text) to service_role;
create function kinsmusic.record_donation(p_checkout text,p_intent text,p_amount integer,p_currency text,p_event text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 insert into kinsmusic_private.webhook_events(provider,event_id) values('stripe',p_event) on conflict do nothing;
 if not found then return false; end if;
 insert into kinsmusic_private.payments(kind,stripe_checkout_id,stripe_payment_intent,amount_cents,currency,status)
 values('donation',p_checkout,p_intent,p_amount,p_currency,'paid') on conflict(stripe_checkout_id) do nothing;
 return true;
end $$;
revoke all on function kinsmusic.record_donation(text,text,integer,text,text) from public,anon,authenticated;
grant execute on function kinsmusic.record_donation(text,text,integer,text,text) to service_role;
commit;


-- 0005_campaign_submission
begin;
create function kinsmusic.submit_campaign(p_name text,p_email text,p_destination text,p_banner text)
returns uuid language plpgsql security definer set search_path='' as $$
declare aid uuid; cid uuid;
begin
 if char_length(p_name) not between 1 and 120 or char_length(p_email) not between 3 and 254 or p_destination !~ '^https://' or p_banner !~ '^[a-zA-Z0-9/_-]+\.(png|jpg|webp)$' then raise exception 'invalid campaign'; end if;
 insert into kinsmusic_private.advertisers(business_name,email,website_url) values(p_name,p_email,p_destination) returning id into aid;
 insert into kinsmusic_private.campaigns(advertiser_id,banner_path,destination_url) values(aid,p_banner,p_destination) returning id into cid;
 return cid;
end $$;
revoke all on function kinsmusic.submit_campaign(text,text,text,text) from public,anon,authenticated;
grant execute on function kinsmusic.submit_campaign(text,text,text,text) to service_role;
commit;


-- 0006_campaign_payments
begin;
create function kinsmusic.approve_campaign(p_id uuid,p_amount integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c kinsmusic_private.campaigns; a kinsmusic_private.advertisers;
begin
 if p_amount not between 100 and 1000000 then raise exception 'invalid amount'; end if;
 update kinsmusic_private.campaigns set status='approved',amount_cents=p_amount where id=p_id and status='submitted' returning * into c;
 if not found then raise exception 'campaign not available'; end if;
 select * into a from kinsmusic_private.advertisers where id=c.advertiser_id;
 return jsonb_build_object('id',c.id,'amount_cents',c.amount_cents,'email',a.email);
end $$;
create function kinsmusic.record_campaign_payment(p_campaign uuid,p_checkout text,p_intent text,p_amount integer,p_currency text,p_event text)
returns boolean language plpgsql security definer set search_path='' as $$
declare c kinsmusic_private.campaigns;
begin
 select * into c from kinsmusic_private.campaigns where id=p_campaign for update;
 if not found or c.amount_cents is distinct from p_amount or p_currency<>'cad' then raise exception 'invalid payment'; end if;
 insert into kinsmusic_private.webhook_events(provider,event_id) values('stripe',p_event) on conflict do nothing;
 if not found then return false; end if;
 insert into kinsmusic_private.payments(kind,campaign_id,stripe_checkout_id,stripe_payment_intent,amount_cents,currency,status) values('advertising',p_campaign,p_checkout,p_intent,p_amount,p_currency,'paid') on conflict(stripe_checkout_id) do nothing;
 if c.status='approved' then update kinsmusic_private.campaigns set status='paid' where id=p_campaign; end if;
 return true;
end $$;
create function kinsmusic.publish_campaign(p_id uuid,p_days integer,p_storage_base text)
returns uuid language plpgsql security definer set search_path='' as $$
declare c kinsmusic_private.campaigns; a kinsmusic_private.advertisers;
begin
 if p_days not between 1 and 365 then raise exception 'invalid duration'; end if;
 select * into c from kinsmusic_private.campaigns where id=p_id and status='paid' for update;
 if not found then raise exception 'paid campaign required'; end if;
 select * into a from kinsmusic_private.advertisers where id=c.advertiser_id;
 insert into kinsmusic.published_ads(id,session_id,business_name,banner_url,destination_url,starts_at,ends_at) values(c.id,c.session_id,a.business_name,p_storage_base||'/'||c.banner_path,c.destination_url,now(),now()+make_interval(days=>p_days));
 update kinsmusic_private.campaigns set status='published',starts_at=now(),ends_at=now()+make_interval(days=>p_days) where id=p_id;
 return p_id;
end $$;
revoke all on function kinsmusic.approve_campaign(uuid,integer),kinsmusic.record_campaign_payment(uuid,text,text,integer,text,text),kinsmusic.publish_campaign(uuid,integer,text) from public,anon,authenticated;
grant execute on function kinsmusic.approve_campaign(uuid,integer),kinsmusic.record_campaign_payment(uuid,text,text,integer,text,text),kinsmusic.publish_campaign(uuid,integer,text) to service_role;
commit;


-- 0007_quota_budget
begin;
create function kinsmusic.reserve_youtube_units(p_units integer,p_budget integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer; d date := (now() at time zone 'America/Los_Angeles')::date;
begin
 if p_units not in (1,100) or p_budget<p_units then return false; end if;
 insert into kinsmusic_private.api_usage(day,operation,count) values(d,'youtube_units',p_units)
 on conflict(day,operation) do update set count=kinsmusic_private.api_usage.count+p_units where kinsmusic_private.api_usage.count<=p_budget-p_units returning count into n;
 return n is not null;
end $$;
revoke all on function kinsmusic.reserve_youtube_units(integer,integer) from public,anon,authenticated;
grant execute on function kinsmusic.reserve_youtube_units(integer,integer) to service_role;
commit;


-- 0008_campaign_retry
begin;
create or replace function kinsmusic.approve_campaign(p_id uuid,p_amount integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c kinsmusic_private.campaigns; a kinsmusic_private.advertisers;
begin
 if p_amount not between 100 and 1000000 then raise exception 'invalid amount'; end if;
 select * into c from kinsmusic_private.campaigns where id=p_id for update;
 if not found then raise exception 'campaign not available'; end if;
 if c.status='submitted' then
 update kinsmusic_private.campaigns set status='approved',amount_cents=p_amount where id=p_id returning * into c;
 elsif c.status<>'approved' or c.amount_cents is distinct from p_amount then raise exception 'campaign not available';
 end if;
 select * into a from kinsmusic_private.advertisers where id=c.advertiser_id;
 return jsonb_build_object('id',c.id,'amount_cents',c.amount_cents,'email',a.email);
end $$;
commit;


-- 0009_queue_admin
begin;
alter table kinsmusic.song_requests add column priority_rank bigint not null default 0;
create or replace function kinsmusic.advance_queue(p_session uuid,p_controller uuid,p_revision bigint,p_finished uuid,p_outcome text default 'played')
returns kinsmusic.playback_state language plpgsql security definer set search_path='' as $$
declare st kinsmusic.playback_state; nxt uuid;
begin
  if p_outcome not in ('played','skipped','failed') then raise exception 'invalid outcome'; end if;
  perform 1 from kinsmusic.sessions where id=p_session and status='open' for update;
  if not found then raise exception 'session unavailable'; end if;
  perform 1 from kinsmusic_private.playback_leases where session_id=p_session and controller_id=p_controller and expires_at>now() for update;
  if not found then raise exception 'controller lease unavailable'; end if;
  insert into kinsmusic.playback_state(session_id) values(p_session) on conflict do nothing;
  select * into st from kinsmusic.playback_state where session_id=p_session for update;
  if st.revision<>p_revision or st.current_request_id is distinct from p_finished then raise exception 'stale playback event'; end if;
  if p_finished is not null then
    update kinsmusic.song_requests set status=p_outcome,finished_at=now() where session_id=p_session and id=p_finished and status='playing';
    if not found then raise exception 'current song unavailable'; end if;
  end if;
  select id into nxt from kinsmusic.song_requests where session_id=p_session and status='queued' order by priority_rank desc, position limit 1 for update;
  if nxt is not null then update kinsmusic.song_requests set status='playing',started_at=now() where id=nxt; end if;
  update kinsmusic.playback_state set current_request_id=nxt,status=case when nxt is null then 'idle' else 'loading' end,revision=revision+1,updated_at=now() where session_id=p_session returning * into st;
  return st;
end $$;

create function kinsmusic.admin_queue(p_actor text,p_slug text,p_action text,p_request uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare sid uuid; st kinsmusic.playback_state; nxt uuid; result jsonb;
begin
 select id into sid from kinsmusic.sessions where slug=p_slug and status='open' for update;
 if sid is null then raise exception 'open session required'; end if;
 if p_action='remove' then
 update kinsmusic.song_requests set status='removed',finished_at=now() where id=p_request and session_id=sid and status='queued';
 if not found then raise exception 'queued request required'; end if;
 elsif p_action='promote' then
 update kinsmusic.song_requests set priority_rank=coalesce((select max(priority_rank) from kinsmusic.song_requests where session_id=sid),0)+1 where id=p_request and session_id=sid and status='queued';
 if not found then raise exception 'queued request required'; end if;
 elsif p_action='skip' then
 select * into st from kinsmusic.playback_state where session_id=sid for update;
 if st.current_request_id is null then raise exception 'no current song'; end if;
 update kinsmusic.song_requests set status='skipped',finished_at=now() where id=st.current_request_id;
 select id into nxt from kinsmusic.song_requests where session_id=sid and status='queued' order by priority_rank desc,position limit 1 for update;
 if nxt is not null then update kinsmusic.song_requests set status='playing',started_at=now() where id=nxt; end if;
 update kinsmusic.playback_state set current_request_id=nxt,status=case when nxt is null then 'idle' else 'loading' end,revision=revision+1,updated_at=now() where session_id=sid;
 elsif p_action<>'queue' then raise exception 'invalid action';
 end if;
 insert into kinsmusic_private.admin_actions(actor,action,target_id) values(p_actor,p_action,coalesce(p_request,sid));
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into result from (select id,title,status from kinsmusic.song_requests where session_id=sid and status in ('queued','playing') order by (status='playing') desc,priority_rank desc,position limit 15) q;
 return result;
end $$;
revoke all on function kinsmusic.admin_queue(text,text,text,uuid) from public,anon,authenticated;
grant execute on function kinsmusic.admin_queue(text,text,text,uuid) to service_role;
commit;


-- 0010_guest_accounts
begin;
create function kinsmusic.submit_account_song(p_slug text,p_video_id text,p_title text,p_channel text,p_duration integer,p_thumbnail text,p_guest_hash text,p_user uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare rid uuid;
begin
 if p_user is not null and not exists(select 1 from auth.users where id=p_user) then raise exception 'invalid account'; end if;
 rid:=kinsmusic.submit_song(p_slug,p_video_id,p_title,p_channel,p_duration,p_thumbnail,p_guest_hash);
 if p_user is not null then update kinsmusic_private.request_owners set user_id=p_user where request_id=rid; end if;
 return rid;
end $$;
revoke all on function kinsmusic.submit_account_song(text,text,text,text,integer,text,text,uuid) from public,anon,authenticated;
grant execute on function kinsmusic.submit_account_song(text,text,text,text,integer,text,text,uuid) to service_role;
commit;


-- 0011_public_analytics
begin;
create function kinsmusic.music_analytics() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('played',(select count(*) from kinsmusic.song_requests where status='played'),'partners',(select count(distinct c.advertiser_id) from kinsmusic_private.campaigns c join kinsmusic.published_ads a on a.id=c.id where a.enabled and now()>=a.starts_at and now()<a.ends_at));
$$;
revoke all on function kinsmusic.music_analytics() from public;
grant execute on function kinsmusic.music_analytics() to anon,authenticated,service_role;
commit;


-- 0012_song_notes
begin;
alter table kinsmusic.song_requests add column public_note text check(char_length(public_note)<=100);
create function kinsmusic.submit_noted_song(p_slug text,p_video_id text,p_title text,p_channel text,p_duration integer,p_thumbnail text,p_guest_hash text,p_user uuid,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare rid uuid;
begin
 if char_length(coalesce(p_note,''))>100 then raise exception 'note too long'; end if;
 rid:=kinsmusic.submit_account_song(p_slug,p_video_id,p_title,p_channel,p_duration,p_thumbnail,p_guest_hash,p_user);
 -- Notes are private until reviewed by the administrator.
 update kinsmusic_private.request_owners set note=nullif(trim(p_note),'') where request_id=rid;
 return rid;
end $$;
create function kinsmusic.review_song_note(p_request uuid,p_approve boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update kinsmusic.song_requests s set public_note=case when p_approve then o.note else null end from kinsmusic_private.request_owners o where s.id=p_request and o.request_id=s.id;
 return found;
end $$;
revoke all on function kinsmusic.submit_noted_song(text,text,text,text,integer,text,text,uuid,text),kinsmusic.review_song_note(uuid,boolean) from public,anon,authenticated;
grant execute on function kinsmusic.submit_noted_song(text,text,text,text,integer,text,text,uuid,text),kinsmusic.review_song_note(uuid,boolean) to service_role;
commit;


-- 0013_note_review
begin;
create function kinsmusic.pending_song_notes(p_slug text) returns jsonb language sql security definer set search_path='' as $$
select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select r.id,r.title,o.note from kinsmusic.song_requests r join kinsmusic_private.request_owners o on o.request_id=r.id join kinsmusic.sessions s on s.id=r.session_id where s.slug=p_slug and r.status='queued' and o.note is not null and r.public_note is null limit 15) x;
$$;
revoke all on function kinsmusic.pending_song_notes(text) from public,anon,authenticated;
grant execute on function kinsmusic.pending_song_notes(text) to service_role;
commit;


-- 0014_guest_priority
begin;
alter table kinsmusic_private.request_owners add column priority_used boolean not null default false;
create function kinsmusic.guest_promote(p_slug text,p_request uuid,p_hash text) returns boolean language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 select id into sid from kinsmusic.sessions where slug=p_slug and status='open' for update;
 if sid is null then raise exception 'session unavailable'; end if;
 update kinsmusic_private.request_owners o set priority_used=true from kinsmusic.song_requests r where o.request_id=p_request and r.id=o.request_id and r.session_id=sid and r.status='queued' and o.guest_key_hash=p_hash and not o.priority_used;
 if not found then raise exception 'priority unavailable'; end if;
 update kinsmusic.song_requests set priority_rank=greatest(priority_rank,1) where id=p_request;
 return true;
end $$;
revoke all on function kinsmusic.guest_promote(text,uuid,text) from public,anon,authenticated;
grant execute on function kinsmusic.guest_promote(text,uuid,text) to service_role;
commit;