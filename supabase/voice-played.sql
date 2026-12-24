-- Voice messages: the guest's $1 is taken only after a phone has really played their message.
-- A listening phone reports "played" when the message finishes (natural voice or the phone's own voice).
-- Run this once in the Supabase SQL editor BEFORE switching on the new server version.
alter table kinsmusic.song_requests add column if not exists note_played_at timestamptz;

-- Called by the server when a phone reports the message played. Only for a song with a message
-- that is playing now or just finished (within 15 minutes), so an old song can't be marked later.
create or replace function kinsmusic.note_played(p_id uuid)
returns boolean language sql security definer set search_path='' as $$
 with u as (
  update kinsmusic.song_requests set note_played_at = coalesce(note_played_at, now())
  where id = p_id and public_note is not null
   and (status = 'playing' or (status in ('played','skipped') and finished_at > now() - interval '15 minutes'))
  returning 1)
 select exists(select 1 from u);
$$;
revoke all on function kinsmusic.note_played(uuid) from public, anon, authenticated;
grant execute on function kinsmusic.note_played(uuid) to service_role;

-- Same as before, with one change: a voice message is captured only if it was played (note_played_at);
-- a song that ended without its message being heard gets its hold dropped ("not_played").
create or replace function kinsmusic.extras_due()
returns table(id uuid,kind text,method text,payment_intent text,action text,reason text)
language sql stable security definer set search_path='' as $$
 select e.id,e.kind,e.method,e.payment_intent,
  case
   when e.cancel_requested then 'cancel'
   when e.request_id is null then 'cancel'
   when r.status in ('played','skipped') and e.kind='move_up' then 'capture'
   when r.status in ('played','skipped') and r.public_note is not null and r.note_played_at is not null then 'capture'
   else 'cancel' end,
  case
   when e.cancel_requested then coalesce(e.reason,'not_approved')
   when e.request_id is null then case when e.created_at<now()-interval '6 days' then 'expired' else 'not_used' end
   when r.status in ('played','skipped') and e.kind='voice' and r.public_note is not null and r.note_played_at is null then 'not_played'
   when r.status in ('played','skipped') then 'not_approved'
   when r.status='removed' then 'removed'
   when e.created_at<now()-interval '6 days' then 'expired'
   else 'not_played' end
 from kinsmusic_private.extras e
 left join kinsmusic.song_requests r on r.id=e.request_id
 left join kinsmusic.sessions s on s.id=r.session_id
 where e.status in ('held','used')
  and (
   e.cancel_requested
   or (e.request_id is null and e.created_at<now()-interval '1 hour')
   or r.status in ('played','skipped','removed','failed')
   or (r.status='queued' and s.status='closed')
   or e.created_at<now()-interval '6 days')
 limit 50;
$$;
notify pgrst, 'reload schema';
