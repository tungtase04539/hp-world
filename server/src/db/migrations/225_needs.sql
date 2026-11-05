-- G10 only. Values have no survival penalties beyond the shared effects().
-- No existing table is altered; all account-owned rows cascade on erasure.
CREATE TABLE v2_needs (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  hunger double precision NOT NULL CHECK (hunger >= 0 AND hunger <= 100),
  energy double precision NOT NULL CHECK (energy >= 0 AND energy <= 100),
  evaluated_ms double precision NOT NULL CHECK (evaluated_ms >= 0),
  mode text NOT NULL CHECK (mode IN ('offline','idle','active','running','heavy','bench','sleep')),
  buff_until double precision NOT NULL CHECK (buff_until >= 0),
  task_heavy boolean NOT NULL DEFAULT false,
  sleep_since double precision,
  updated_at timestamptz NOT NULL
);
CREATE TABLE v2_needs_receipts (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  key text NOT NULL,
  intent jsonb NOT NULL CHECK (jsonb_typeof(intent) = 'object'),
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, key)
);
CREATE TABLE v2_needs_cost_days (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  vn_day date NOT NULL,
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  PRIMARY KEY (account_id, vn_day)
);
ALTER TABLE v2_needs ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_needs_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_needs_cost_days ENABLE ROW LEVEL SECURITY;
