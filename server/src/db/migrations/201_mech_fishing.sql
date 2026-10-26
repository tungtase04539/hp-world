-- Existing casts retain the original worm bait. Account cascade/RLS stay intact.
ALTER TABLE life2_casts ADD COLUMN bait_id text NOT NULL DEFAULT 'life2_bait';
