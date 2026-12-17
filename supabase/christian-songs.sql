-- 20 popular Christian songs for the auto playlist, with their official YouTube videos already
-- chosen (no YouTube search needed). The server checks each one once (length, music, clean)
-- within 10 minutes; anything that fails is marked missing and never plays.
-- Safe to run more than once: a video that is already in the list is skipped.
insert into kinsmusic.default_songs(label, query, video_id)
select v.label, v.label, v.video_id from (values
  ('Hard Fought Hallelujah - Brandon Lake & Jelly Roll', 'YJNFAaWJhp0'),
  ('Your Way''s Better - Forrest Frank', 'HP6tWnkftpI'),
  ('What An Awesome God - Phil Wickham', 'sT5whoRt4wA'),
  ('Praise - Elevation Worship', 'gFWwW6Pi7hA'),
  ('That''s Who I Praise - Brandon Lake', 'hefLdjeclSs'),
  ('The Truth - Megan Woods', '85I6HI2E4AA'),
  ('Dusty Bibles - Josiah Queen', 'IM2nMeXvor0'),
  ('Goodbye Yesterday - Elevation Rhythm & Gracie Binion', 'yBbVx16LFcU'),
  ('Still Waters (Psalm 23) - Leanna Crawford', '6zluKUjrZ0Y'),
  ('God I''m Just Grateful - Elevation Worship & Chandler Moore', 'nlCgfY-IyAc'),
  ('Way Maker - Leeland', 'PwBAxmRLIxA'),
  ('Goodness of God - CeCe Winans', '9sE5kEnitqE'),
  ('Firm Foundation (He Won''t) - Cody Carnes', 'tc8l2u4uRVM'),
  ('You Say - Lauren Daigle', 'sIaT8Jl2zpI'),
  ('What A Beautiful Name - Hillsong Worship', 'r5L6QlAH3L4'),
  ('Living Hope - Phil Wickham', 'u-1fwZtKJSM'),
  ('10,000 Reasons (Bless The Lord) - Matt Redman', 'Q5x6usZAIz4'),
  ('Somebody Prayed - Crowder', 'GVITQPGlI30'),
  ('Build My Life - Pat Barrett', 'QZW4_8_zCBE'),
  ('There Was Jesus - Zach Williams & Dolly Parton', '37wV6D49iEY')
) as v(label, video_id)
where not exists (select 1 from kinsmusic.default_songs d where d.video_id = v.video_id);
select count(*) as auto_songs_total, count(*) filter (where status = 'pending') as waiting_for_check from kinsmusic.default_songs;
