-- TUT-A: learning preferences only. These rows cannot authorise rewards.
CREATE TABLE resident_progress (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 progress jsonb NOT NULL DEFAULT '{"version":1,"done":{}}',
 analytics_consent boolean NOT NULL DEFAULT false,
 active_step text, active_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE resident_observations (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 step_id text NOT NULL, outcome text NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,step_id)
);
