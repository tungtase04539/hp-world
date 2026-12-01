-- Owner KF1c; 241 belongs to KF1b. Only producer evidence is stored here.
CREATE TABLE v2_kf1_rare_receipt (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 entry_id varchar(100) NOT NULL CHECK (entry_id ~ '^so\.rare\.r[0-9]{2}_[a-z0-9_]+$'),
 receipt_id varchar(70) NOT NULL UNIQUE CHECK (receipt_id ~ '^kf1c\.[0-9a-f]{64}$'),
 source_kind varchar(16) NOT NULL CHECK (source_kind IN ('side_story','job','event','so')),
 source_id varchar(160) NOT NULL CHECK (source_id ~ '^[a-z0-9_.:-]{1,160}$'),
 source_ref jsonb NOT NULL CHECK (jsonb_typeof(source_ref)='object' AND octet_length(source_ref::text)<=512),
 found_at timestamptz NOT NULL,
 so_pending boolean NOT NULL DEFAULT true,
 PRIMARY KEY(account_id,entry_id)
);
ALTER TABLE v2_kf1_rare_receipt ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON v2_kf1_rare_receipt FROM PUBLIC;

CREATE FUNCTION v2_kf1_rare_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (to_jsonb(NEW)-'so_pending') IS DISTINCT FROM (to_jsonb(OLD)-'so_pending')
    OR (NOT OLD.so_pending AND NEW.so_pending) THEN
  RAISE EXCEPTION 'immutable_rare_receipt';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION v2_kf1_rare_immutable() FROM PUBLIC;
CREATE TRIGGER v2_kf1_rare_immutable BEFORE UPDATE ON v2_kf1_rare_receipt
 FOR EACH ROW EXECUTE FUNCTION v2_kf1_rare_immutable();

-- eraseAccount owns the accounts row lock before this trigger, as in 228.
CREATE FUNCTION v2_kf1_rare_cleanup() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status='deleted' AND OLD.status IS DISTINCT FROM NEW.status THEN
  EXECUTE format('DELETE FROM %I.v2_kf1_rare_receipt WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION v2_kf1_rare_cleanup() FROM PUBLIC;
CREATE TRIGGER v2_kf1_rare_account_tombstone AFTER UPDATE OF status ON accounts
 FOR EACH ROW EXECUTE FUNCTION v2_kf1_rare_cleanup();
