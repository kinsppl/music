-- 1. A second lock (row level security) on the four private lists that had only one. The server still gets in.
-- 2. Password guesses: each try is counted before it is checked, at most 5 in 15 minutes from one connection,
--    and at most 20 in an hour from everyone together. A right password is taken off the count.
-- Run once in the Supabase SQL editor, before the server version that uses admin_password_ok. Safe to run again.
alter table kinsmusic_private.extras enable row level security;
alter table kinsmusic_private.song_strikes enable row level security;
alter table kinsmusic_private.song_pauses enable row level security;
alter table kinsmusic_private.admin_failures enable row level security;

create or replace function kinsmusic.admin_password_check(p_key text, p_failed boolean default false)
returns boolean language plpgsql security definer set search_path='' as $$
declare blocked boolean;
begin
  perform pg_advisory_xact_lock(hashtext('kinsmusic.admin_password'));
  delete from kinsmusic_private.admin_failures where at < now() - interval '1 day';
  blocked := (select count(1) from kinsmusic_private.admin_failures where key = p_key and at > now() - interval '15 minutes') >= 5
          or (select count(1) from kinsmusic_private.admin_failures where at > now() - interval '1 hour') >= 20;
  if p_failed and not blocked then insert into kinsmusic_private.admin_failures(key) values (p_key); end if;
  return not blocked;
end $$;
revoke all on function kinsmusic.admin_password_check(text, boolean) from public, anon, authenticated;
grant execute on function kinsmusic.admin_password_check(text, boolean) to service_role;

create or replace function kinsmusic.admin_password_ok(p_key text)
returns void language sql security definer set search_path='' as $$
  delete from kinsmusic_private.admin_failures where ctid = (select ctid from kinsmusic_private.admin_failures where key = p_key order by at desc limit 1);
$$;
revoke all on function kinsmusic.admin_password_ok(text) from public, anon, authenticated;
grant execute on function kinsmusic.admin_password_ok(text) to service_role;
notify pgrst, 'reload schema';
