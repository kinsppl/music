-- Admin controls on the website, behind a password only the owner knows (kept as a server secret,
-- checked by the Worker, never sent to phones). Run once in the Supabase SQL editor.

-- 1. Auto songs can be archived (taken out of the auto playlist, kept so they can come back).
alter table kinsmusic.default_songs drop constraint if exists default_songs_status_check;
alter table kinsmusic.default_songs add constraint default_songs_status_check check (status in ('pending','ready','missing','archived'));
alter table kinsmusic.default_songs add column if not exists archived_at timestamptz;

create or replace function kinsmusic.admin_archive_default(p_id integer, p_archive boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r record;
begin
  update kinsmusic.default_songs
     set status = case when p_archive then 'archived' else 'ready' end,
         archived_at = case when p_archive then now() else null end
   where id = p_id and status = case when p_archive then 'ready' else 'archived' end
  returning id, coalesce(title, label) as title into r;
  if r.id is null then raise exception 'song not found'; end if;
  insert into kinsmusic_private.admin_actions(actor, action, target_id)
  values ('website', case when p_archive then 'archive_default' else 'restore_default' end, null);
  return jsonb_build_object('id', r.id, 'title', r.title, 'archived', p_archive);
end $$;
revoke all on function kinsmusic.admin_archive_default(integer, boolean) from public, anon, authenticated;
grant execute on function kinsmusic.admin_archive_default(integer, boolean) to service_role;

-- 2. Wrong password tries: at most 5 in 15 minutes from one connection, then it waits.
create table if not exists kinsmusic_private.admin_failures (key text not null, at timestamptz not null default now());
create index if not exists admin_failures_key_at on kinsmusic_private.admin_failures(key, at);
revoke all on kinsmusic_private.admin_failures from public, anon, authenticated;

create or replace function kinsmusic.admin_password_check(p_key text, p_failed boolean default false)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  delete from kinsmusic_private.admin_failures where at < now() - interval '1 day';
  if p_failed then insert into kinsmusic_private.admin_failures(key) values (p_key); end if;
  return (select count(*) from kinsmusic_private.admin_failures where key = p_key and at > now() - interval '15 minutes') < 5;
end $$;
revoke all on function kinsmusic.admin_password_check(text, boolean) from public, anon, authenticated;
grant execute on function kinsmusic.admin_password_check(text, boolean) to service_role;
