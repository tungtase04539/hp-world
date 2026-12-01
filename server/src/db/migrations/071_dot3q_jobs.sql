-- Job rewards and balances are committed together; ledger rows are append-only in the store.
CREATE TABLE job_levels (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  job_id text NOT NULL CHECK (job_id IN ('shipper', 'xeom', 'taxi', 'quancoc', 'guide', 'photographer', 'fisher', 'musician')),
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  level smallint NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 10),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, job_id)
);
CREATE TABLE job_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  offer_id text NOT NULL,
  job_id text NOT NULL CHECK (job_id IN ('shipper', 'xeom', 'taxi', 'quancoc', 'guide', 'photographer', 'fisher', 'musician')),
  status text NOT NULL CHECK (status IN ('offered', 'accepted', 'done', 'expired', 'cancelled')),
  route jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(route) = 'array'),
  accepted_at timestamptz,
  finished_at timestamptz,
  expires_at timestamptz NOT NULL,
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  UNIQUE (account_id, offer_id)
);
CREATE INDEX job_contracts_account_status_idx ON job_contracts (account_id, status);
CREATE INDEX job_contracts_account_expiry_idx ON job_contracts (account_id, expires_at);
CREATE TABLE wallet_ledger (
  id bigserial PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  idempotency_key text NOT NULL UNIQUE,
  source text NOT NULL,
  amount integer NOT NULL CHECK (amount <> 0),
  balance integer NOT NULL CHECK (balance >= 0),
  balance_version integer NOT NULL CHECK (balance_version > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wallet_ledger_account_created_idx ON wallet_ledger (account_id, created_at DESC);
