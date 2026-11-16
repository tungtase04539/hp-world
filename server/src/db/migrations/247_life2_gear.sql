-- ACTGEAR1: optional equipment on casts; missing values retain default looks.
ALTER TABLE life2_casts ADD COLUMN IF NOT EXISTS rod_id text, ADD COLUMN IF NOT EXISTS bait_id text;
