-- Preserve the existing erasure audit/history after the final Auth cascade.
-- Detach identifiers; do not create a new copy of player data or choose a legal retention period.
ALTER TABLE deletion_requests ALTER COLUMN account_id DROP NOT NULL;
ALTER TABLE deletion_requests DROP CONSTRAINT deletion_requests_account_id_fkey;
ALTER TABLE deletion_requests ADD CONSTRAINT deletion_requests_account_id_fkey
  FOREIGN KEY(account_id) REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE sanctions ALTER COLUMN account_id DROP NOT NULL;
ALTER TABLE sanctions DROP CONSTRAINT sanctions_account_id_fkey;
ALTER TABLE sanctions ADD CONSTRAINT sanctions_account_id_fkey
  FOREIGN KEY(account_id) REFERENCES accounts(id) ON DELETE SET NULL;
