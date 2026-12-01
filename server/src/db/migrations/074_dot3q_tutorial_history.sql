-- No invented entry/completion dates for pre-migration accounts.
ALTER TABLE onboarding ADD COLUMN started_at timestamptz;
ALTER TABLE onboarding ADD COLUMN completed_at timestamptz;
ALTER TABLE onboarding ADD COLUMN history jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX onboarding_started_at_idx ON onboarding(started_at);
CREATE INDEX onboarding_completed_at_idx ON onboarding(completed_at);
