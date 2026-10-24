CREATE TABLE onboarding (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  step smallint CHECK (step BETWEEN 0 AND 13),
  skipped integer NOT NULL DEFAULT 0 CHECK (skipped BETWEEN 0 AND 16383),
  finished boolean NOT NULL DEFAULT false,
  starter_granted_at timestamptz,
  appearance_pending boolean NOT NULL DEFAULT false,
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE passport_stamps (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  landmark_id text NOT NULL CHECK (landmark_id IN ('station', 'opera', 'quanhoa', 'lechan', 'lake', 'market', 'cathedral', 'postoffice', 'museum', 'bridge', 'port', 'dennghe', 'dinhhk', 'chuahang')),
  stamped_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, landmark_id)
);
CREATE TABLE account_entitlements (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  item_id text NOT NULL CHECK (item_id ~ '^[a-z0-9_]{2,64}$'),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 100),
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, item_id)
);
