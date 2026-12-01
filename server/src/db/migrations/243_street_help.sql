-- NX149: retained mechanic tasks and committed work, without economic awards.
-- Unqualified names follow the public/game search_path of the runner.
CREATE TABLE IF NOT EXISTS v2_street_help (
  help_id uuid PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  occurrence_key text NOT NULL CHECK (length(occurrence_key) BETWEEN 1 AND 160
    AND occurrence_key ~ '^k[1-8]\.-?[0-9]+\.[01]$'),
  event_type text NOT NULL CHECK (event_type ~ '^[a-z][a-z0-9_]{0,95}$'),
  area text NOT NULL CHECK (area ~ '^K[1-8]$'),
  lead_npc_id text NOT NULL CHECK (lead_npc_id ~ '^npc\.n[0-9]{2}_[a-z0-9_]+$'),
  status text NOT NULL CHECK (status IN ('pending','succeeded')),
  started_at bigint NOT NULL CHECK (started_at BETWEEN 0 AND 7999999999999999),
  completed_at bigint CHECK (completed_at BETWEEN started_at AND 7999999999999999),
  task_hash text NOT NULL CHECK (task_hash ~ '^[0-9a-f]{64}$'),
  proof_hash text CHECK (proof_hash ~ '^[0-9a-f]{64}$'),
  occurrence jsonb NOT NULL CHECK ((jsonb_typeof(occurrence)='object'
    AND occurrence->>'id'=occurrence_key AND occurrence->>'type'=event_type
    AND occurrence->>'zone'=area
    AND occurrence ?& ARRAY['id','type','zone','gameDay','startHour','endHour']) IS TRUE),
  seed text NOT NULL CHECK (length(seed) BETWEEN 1 AND 160),
  task jsonb NOT NULL CHECK (jsonb_typeof(task)='object'),
  start_result jsonb NOT NULL CHECK ((jsonb_typeof(start_result)='object'
    AND start_result->>'ok'='true' AND jsonb_typeof(start_result->'task')='object') IS TRUE),
  proof_events jsonb CHECK (jsonb_typeof(proof_events)='array'),
  submit_result jsonb CHECK (submit_result IS NULL OR (jsonb_typeof(submit_result)='object'
    AND submit_result->>'ok'='true' AND jsonb_typeof(submit_result->'receipt')='object') IS TRUE),
  UNIQUE(account_id,occurrence_key),
  UNIQUE(account_id,help_id),
  CHECK ((status='pending' AND completed_at IS NULL AND proof_hash IS NULL
      AND proof_events IS NULL AND submit_result IS NULL)
    OR (status='succeeded' AND completed_at IS NOT NULL AND proof_hash IS NOT NULL
      AND proof_events IS NOT NULL AND submit_result IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS v2_street_help_account_status_help_idx
  ON v2_street_help(account_id,status,help_id);

CREATE TABLE IF NOT EXISTS v2_street_help_requests (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('start','submit')),
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  help_id uuid NOT NULL,
  result jsonb NOT NULL CHECK ((jsonb_typeof(result)='object' AND result->>'ok'='true') IS TRUE),
  PRIMARY KEY(account_id,request_id),
  FOREIGN KEY(account_id,help_id) REFERENCES v2_street_help(account_id,help_id) ON DELETE CASCADE
);
ALTER TABLE v2_street_help ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_street_help_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON v2_street_help,v2_street_help_requests FROM PUBLIC;
-- The existing runner supplies FORCE RLS and server_only in game.
