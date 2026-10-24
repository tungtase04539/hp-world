-- Forward-only: keep checksums of already applied 075/141-144 intact.
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname=current_schema() AND p.prokind='f' LOOP
  EXECUTE format('ALTER FUNCTION %s SET search_path = pg_catalog, %I, pg_temp', f.signature, current_schema());
 END LOOP;
END $$;
ALTER TABLE private_images ADD COLUMN bytes bigint NOT NULL DEFAULT 8388608 CHECK(bytes>=0);
CREATE TABLE auth_deletions(account_id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0);
-- Deliberately no FK: this outbox must survive Auth cascade and game tombstone removal.
