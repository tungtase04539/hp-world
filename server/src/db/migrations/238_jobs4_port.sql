-- One mixed-job store: G3g owns ca_tau; G6g owns tour_photo. No G2 group rows.
CREATE TABLE v2_jobs4_mixed_shift (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('ca_tau','tour_photo')),
  leader uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  party_id uuid NOT NULL,
  seed text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','running','done','cancelled')),
  round integer NOT NULL DEFAULT 0 CHECK (round >= 0),
  scenario jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(scenario) = 'object'),
  state jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(state) = 'object'),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  expires_at timestamptz NOT NULL
);
CREATE TABLE v2_jobs4_mixed_member (
  shift_id uuid NOT NULL REFERENCES v2_jobs4_mixed_shift(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (length(role) BETWEEN 1 AND 160),
  device_key text,
  round integer NOT NULL DEFAULT 0 CHECK (round >= 0),
  task_id text CHECK (task_id ~ '^j4:[0-9a-f-]{36}$'),
  log jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(log) = 'array'),
  submitted_at timestamptz,
  result jsonb,
  PRIMARY KEY (shift_id,account_id),
  UNIQUE (shift_id,role)
);
CREATE INDEX v2_jobs4_mixed_due ON v2_jobs4_mixed_shift(kind,status,expires_at,id);
CREATE INDEX v2_jobs4_mixed_leader ON v2_jobs4_mixed_shift(leader,kind,status);
CREATE INDEX v2_jobs4_mixed_party ON v2_jobs4_mixed_shift(party_id,kind,status);
CREATE INDEX v2_jobs4_mixed_account ON v2_jobs4_mixed_member(account_id,shift_id);
-- Create retries remain discoverable after completion, cancellation and restart.
CREATE UNIQUE INDEX v2_jobs4_port_create_receipt ON v2_jobs4_mixed_shift
  (leader, (state #>> '{port,create,reqId}')) WHERE kind='ca_tau';
ALTER TABLE v2_jobs4_mixed_shift ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_jobs4_mixed_member ENABLE ROW LEVEL SECURITY;
