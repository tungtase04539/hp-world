-- Durable shutdown receipts and indexes used by the tombstone purge job.
CREATE TABLE persist_writers (
  writer_id   uuid PRIMARY KEY,
  sequence    bigint NOT NULL CHECK (sequence > 0)
);

CREATE INDEX IF NOT EXISTS accounts_deleted_purge_idx
  ON accounts (deleted_at) WHERE status = 'deleted';
CREATE INDEX IF NOT EXISTS reports_target_status_resolved_idx
  ON reports (target_id, status, resolved_at);
CREATE INDEX IF NOT EXISTS sanctions_account_active_idx
  ON sanctions (account_id, revoked_at, until);
