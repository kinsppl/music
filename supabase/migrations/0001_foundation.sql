-- Kinsmusic foundation. All mutations go through the trusted backend.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{3,80}$'),
  venue text not null,
  status text not null default 'closed' check (status in ('open','closed')),
  submissions_open boolean not null default false,
  created_at timestamptz not null default now()
);
create table private.hosts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.song_requests (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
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
create unique index one_active_video on public.song_requests(session_id,video_id) where status in ('queued','playing');
create unique index one_playing_song on public.song_requests(session_id) where status='playing';
create index queue_order on public.song_requests(session_id,status,position);
create table private.request_owners (
  request_id uuid primary key references public.song_requests(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  guest_key_hash text,
  note text check (char_length(note) <= 500)
);
create table public.playback_state (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  current_request_id uuid,
  status text not null default 'idle' check (status in ('idle','loading','playing','paused','blocked','offline')),
  revision bigint not null default 0,
  updated_at timestamptz not null default now(),
  foreign key (session_id,current_request_id) references public.song_requests(session_id,id)
);
create table private.playback_leases (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  controller_id uuid not null,
  expires_at timestamptz not null
);
create table private.advertisers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  business_name text not null,
  email text not null,
  website_url text,
  created_at timestamptz not null default now()
);
create table private.campaigns (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null references private.advertisers(id),
  session_id uuid references public.sessions(id),
  banner_path text not null,
  destination_url text not null,
  status text not null default 'submitted' check (status in ('submitted','approved','rejected','paid','published','suspended','expired')),
  amount_cents integer check (amount_cents > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create table public.published_ads (
  id uuid primary key references private.campaigns(id) on delete cascade,
  session_id uuid references public.sessions(id),
  business_name text not null,
  banner_url text not null,
  destination_url text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  enabled boolean not null default true
);
create table private.payments (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('donation','advertising')),
  campaign_id uuid references private.campaigns(id),
  user_id uuid references auth.users(id) on delete set null,
  stripe_checkout_id text unique,
  stripe_payment_intent text unique,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'cad' check (currency ~ '^[a-z]{3}$'),
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded','partially_refunded')),
  created_at timestamptz not null default now(),
  check ((kind='advertising') = (campaign_id is not null))
);
create table private.webhook_events (
  provider text not null check (provider in ('stripe','telegram')),
  event_id text not null,
  processed_at timestamptz not null default now(),
  primary key (provider,event_id)
);
create table private.admin_actions (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  target_id uuid,
  created_at timestamptz not null default now()
);
create table private.api_usage (
  day date not null,
  operation text not null,
  count integer not null default 0 check (count >= 0),
  primary key(day,operation)
);
alter table public.sessions enable row level security;
alter table public.song_requests enable row level security;
alter table public.playback_state enable row level security;
alter table public.published_ads enable row level security;
revoke all on public.sessions,public.song_requests,public.playback_state,public.published_ads from anon,authenticated;
grant select on public.sessions,public.song_requests,public.playback_state,public.published_ads to anon,authenticated;
grant all on public.sessions,public.song_requests,public.playback_state,public.published_ads to service_role;
create policy read_open_sessions on public.sessions for select to anon,authenticated using (status='open');
create policy read_live_queue on public.song_requests for select to anon,authenticated using (status in ('queued','playing','played') and exists(select 1 from public.sessions s where s.id=session_id and s.status='open'));
create policy read_live_state on public.playback_state for select to anon,authenticated using (exists(select 1 from public.sessions s where s.id=session_id and s.status='open'));
create policy read_active_ads on public.published_ads for select to anon,authenticated using (enabled and now() >= starts_at and now() < ends_at and (session_id is null or exists(select 1 from public.sessions s where s.id=session_id and s.status='open')));
do $$ declare t text; begin
  foreach t in array array['hosts','request_owners','playback_leases','advertisers','campaigns','payments','webhook_events','admin_actions','api_usage'] loop
    execute format('alter table private.%I enable row level security',t);
  end loop;
end $$;
grant usage on schema private to service_role;
grant all on all tables in schema private to service_role;
grant usage, select on all sequences in schema private,public to service_role;
create function public.advance_queue(p_session uuid,p_controller uuid,p_revision bigint,p_finished uuid,p_outcome text default 'played')
returns public.playback_state language plpgsql security definer set search_path='' as $$
declare st public.playback_state; nxt uuid;
begin
  if p_outcome not in ('played','skipped','failed') then raise exception 'invalid outcome'; end if;
  perform 1 from public.sessions where id=p_session and status='open' for update;
  if not found then raise exception 'session unavailable'; end if;
  perform 1 from private.playback_leases where session_id=p_session and controller_id=p_controller and expires_at>now() for update;
  if not found then raise exception 'controller lease unavailable'; end if;
  insert into public.playback_state(session_id) values(p_session) on conflict do nothing;
  select * into st from public.playback_state where session_id=p_session for update;
  if st.revision<>p_revision or st.current_request_id is distinct from p_finished then raise exception 'stale playback event'; end if;
  if p_finished is not null then
    update public.song_requests set status=p_outcome,finished_at=now() where session_id=p_session and id=p_finished and status='playing';
    if not found then raise exception 'current song unavailable'; end if;
  end if;
  select id into nxt from public.song_requests where session_id=p_session and status='queued' order by position limit 1 for update;
  if nxt is not null then update public.song_requests set status='playing',started_at=now() where id=nxt; end if;
  update public.playback_state set current_request_id=nxt,status=case when nxt is null then 'idle' else 'loading' end,revision=revision+1,updated_at=now() where session_id=p_session returning * into st;
  return st;
end $$;
revoke all on function public.advance_queue(uuid,uuid,bigint,uuid,text) from public,anon,authenticated;
grant execute on function public.advance_queue(uuid,uuid,bigint,uuid,text) to service_role;
alter publication supabase_realtime add table public.sessions,public.song_requests,public.playback_state,public.published_ads;
commit;
