-- Đợt 3 D3-3 schema only. Account tombstones remain, so erase.js must delete these rows explicitly in Sóng B.
CREATE TABLE quest_progress (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  quest_id text NOT NULL CHECK (quest_id ~ '^[a-z0-9_.]+$'),
  cycle text NOT NULL DEFAULT 'once',
  quest_version integer NOT NULL CHECK (quest_version > 0),
  status text NOT NULL CHECK (status IN ('locked', 'active', 'done', 'claimed', 'skipped')),
  step_id text,
  counters jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(counters) = 'object'),
  choices jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(choices) = 'object'),
  event_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(event_ids) = 'array'),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  PRIMARY KEY (account_id, quest_id, cycle)
);
CREATE INDEX quest_progress_account_status_idx ON quest_progress (account_id, status);
CREATE INDEX quest_progress_account_updated_idx ON quest_progress (account_id, updated_at DESC);
