-- Administrative Auth deletion retries survive process exits and avoid retry storms.
ALTER TABLE auth_deletions ADD COLUMN next_attempt timestamptz NOT NULL DEFAULT now();
CREATE INDEX auth_deletions_due ON auth_deletions(next_attempt);
