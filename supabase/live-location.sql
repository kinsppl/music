-- Live location: where the host is playing right now, shared from the host's phone in host mode.
-- Only a rounded spot (about 11 m) and the place name are kept, never a trail.
-- Run this once in the Supabase SQL editor BEFORE switching on the new server version.
alter table kinsmusic.sessions
  add column if not exists place text,
  add column if not exists place_lat double precision,
  add column if not exists place_lng double precision,
  add column if not exists place_updated_at timestamptz;
notify pgrst, 'reload schema';
