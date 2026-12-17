-- Songs that aren't allowed (too long, not music, explicit): the 3rd within 10 minutes from one
-- phone pauses requests and searches from that phone for 3 minutes. Run once in the Supabase SQL editor.
create table if not exists kinsmusic_private.song_strikes (key text not null, at timestamptz not null default now());
create index if not exists song_strikes_key_at on kinsmusic_private.song_strikes(key, at);
create table if not exists kinsmusic_private.song_pauses (key text primary key, until timestamptz not null);
revoke all on kinsmusic_private.song_strikes, kinsmusic_private.song_pauses from public, anon, authenticated;

-- Returns the seconds this phone still has to wait (0 = it can go on). p_add records one refused song.
create or replace function kinsmusic.song_strike(p_key text, p_add boolean default false)
returns integer language plpgsql security definer set search_path='' as $$
declare wait_until timestamptz;
begin
  delete from kinsmusic_private.song_strikes where at < now() - interval '1 day';
  delete from kinsmusic_private.song_pauses where until < now();
  select until into wait_until from kinsmusic_private.song_pauses where key = p_key;
  if wait_until is not null then return ceil(extract(epoch from wait_until - now()))::integer; end if;
  if not p_add then return 0; end if;
  insert into kinsmusic_private.song_strikes(key) values (p_key);
  if (select count(*) from kinsmusic_private.song_strikes where key = p_key and at > now() - interval '10 minutes') >= 3 then
    delete from kinsmusic_private.song_strikes where key = p_key;
    insert into kinsmusic_private.song_pauses(key, until) values (p_key, now() + interval '3 minutes')
      on conflict (key) do update set until = excluded.until;
    return 180;
  end if;
  return 0;
end $$;
revoke all on function kinsmusic.song_strike(text, boolean) from public, anon, authenticated;
grant execute on function kinsmusic.song_strike(text, boolean) to service_role;
