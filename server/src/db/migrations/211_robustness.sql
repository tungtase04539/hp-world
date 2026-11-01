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

-- J6: migration 147 repaired these D11 FKs only when the parent was game.accounts.
-- Local/PGlite installs have game.party -> public.accounts. Preserve all old migration checksums and repair
-- the same three constraints for the accounts table selected by the migration runner's search_path.
DO $tombstone_fks$ DECLARE f record; BEGIN
  FOR f IN
    SELECT c.conrelid::regclass AS tbl, c.conname, a.attname, c.confrelid::regclass AS parent
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
     WHERE c.contype='f' AND c.confrelid=to_regclass('accounts')
       AND c.confdeltype NOT IN ('c','n') AND cardinality(c.conkey)=1
       AND ((c.conrelid=to_regclass('game.party') AND a.attname='leader_id')
         OR (c.conrelid=to_regclass('game.party_invite') AND a.attname IN ('from_id','to_id')))
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', f.tbl, f.conname);
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %s(id) ON DELETE CASCADE',
      f.tbl, f.conname, f.attname, f.parent);
  END LOOP;
END $tombstone_fks$;

CREATE INDEX reports_reporter_status_resolved_idx ON reports (reporter_id, status, resolved_at);
