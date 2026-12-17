\set ON_ERROR_STOP 1
do $$
declare d integer; r jsonb; i integer;
begin
  select id into d from kinsmusic.default_songs where status = 'ready' order by id limit 1;
  r := kinsmusic.admin_archive_default(d, true);
  if (select status from kinsmusic.default_songs where id = d) <> 'archived' then raise exception 'archive did not stick'; end if;
  -- An archived song is left out of the auto playlist.
  if exists (select 1 from kinsmusic.default_songs where id = d and status = 'ready') then raise exception 'still ready'; end if;
  begin perform kinsmusic.admin_archive_default(d, true); raise exception 'archived twice'; exception when others then if sqlerrm = 'archived twice' then raise; end if; end;
  r := kinsmusic.admin_archive_default(d, false);
  if (select status from kinsmusic.default_songs where id = d) <> 'ready' then raise exception 'restore did not stick'; end if;
  -- Password tries: 5 wrong, then blocked.
  delete from kinsmusic_private.admin_failures where key = 'test-key';
  for i in 1..4 loop if not kinsmusic.admin_password_check('test-key', true) then raise exception 'blocked too early at %', i; end if; end loop;
  if kinsmusic.admin_password_check('test-key', true) then raise exception 'not blocked after 5'; end if;
  if kinsmusic.admin_password_check('other-key') is not true then raise exception 'other phone blocked'; end if;
  delete from kinsmusic_private.admin_failures where key = 'test-key';
end $$;
select 'ADMIN CONTROL TESTS RAN';
