\set ON_ERROR_STOP 1
do $$
declare i integer;
begin
  if (select count(1) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'kinsmusic_private' and c.relkind = 'r' and not c.relrowsecurity) > 0 then raise exception 'a private list has no row level security'; end if;
  delete from kinsmusic_private.admin_failures;
  -- One connection: 5 tries, then it waits. Others can go on.
  for i in 1..5 loop if not kinsmusic.admin_password_check('a', true) then raise exception 'blocked too early at %', i; end if; end loop;
  if kinsmusic.admin_password_check('a', true) then raise exception 'not blocked after 5'; end if;
  if not kinsmusic.admin_password_check('b', false) then raise exception 'other phone blocked'; end if;
  -- A blocked try adds nothing, so waiting really ends.
  if (select count(1) from kinsmusic_private.admin_failures) <> 5 then raise exception 'blocked tries were counted'; end if;
  -- Right passwords never use up the tries.
  for i in 1..50 loop if not kinsmusic.admin_password_check('owner', true) then raise exception 'owner blocked at %', i; end if; perform kinsmusic.admin_password_ok('owner'); end loop;
  -- Many connections together: 20 in an hour, then everyone waits.
  for i in 1..15 loop if not kinsmusic.admin_password_check('r' || i, true) then raise exception 'all blocked too early at %', i; end if; end loop;
  if kinsmusic.admin_password_check('new-robot', true) then raise exception 'not blocked after 20 in total'; end if;
  update kinsmusic_private.admin_failures set at = now() - interval '61 minutes';
  if not kinsmusic.admin_password_check('owner', true) then raise exception 'still blocked after an hour'; end if;
  delete from kinsmusic_private.admin_failures;
end $$;
set role service_role;
select kinsmusic.admin_password_check('role', true), kinsmusic.song_strike('role', true);
reset role;
select 'STOP ROBOTS TESTS RAN';
