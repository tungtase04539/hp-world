-- G16 owns only Sổ state. Names follow the runner's public/game search_path.
CREATE TABLE v2_so_entry (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 entry_id varchar(100) NOT NULL CHECK (entry_id ~ '^so\.[a-z][a-z0-9_]*\.[a-z0-9_]+$'),
 entry jsonb NOT NULL CHECK (jsonb_typeof(entry)='object' AND octet_length(entry::text)<=2048),
 PRIMARY KEY(account_id,entry_id),
 CHECK (entry->>'id'=entry_id AND entry->>'state' IN ('seen_unconfirmed','confirmed'))
);
CREATE TABLE v2_so_evidence (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 entry_id varchar(100) NOT NULL,
 kind varchar(16) NOT NULL CHECK (kind IN ('fish','mission')),
 data jsonb NOT NULL CHECK (jsonb_typeof(data)='object' AND octet_length(data::text)<=2048),
 PRIMARY KEY(account_id,entry_id),
 FOREIGN KEY(account_id,entry_id) REFERENCES v2_so_entry(account_id,entry_id) ON DELETE CASCADE
);
CREATE TABLE v2_so_reward (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 reward_id varchar(120) NOT NULL CHECK (length(reward_id)>0),
 kind varchar(8) NOT NULL CHECK (kind IN ('frame','print','title')),
 data jsonb NOT NULL CHECK (octet_length(data::text)<=8192),
 PRIMARY KEY(account_id,kind,reward_id)
);
CREATE TABLE v2_so_receipt (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id uuid NOT NULL,
 -- Upload identity survives deletion, including photos never used for a mission.
 photo_id uuid NULL UNIQUE,
 fingerprint char(64) NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
 result jsonb NOT NULL CHECK (jsonb_typeof(result)='object' AND octet_length(result::text)<=1048576),
 PRIMARY KEY(account_id,request_id)
);
CREATE TABLE v2_so_told_story (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 entry_id varchar(100) NOT NULL CHECK (entry_id ~ '^so\.stories\.[a-z0-9_]+$'),
 PRIMARY KEY(account_id,entry_id),
 FOREIGN KEY(account_id,entry_id) REFERENCES v2_so_entry(account_id,entry_id) ON DELETE CASCADE
);
CREATE TABLE v2_so_album (
 photo_id uuid PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 captured_at_ms bigint NOT NULL CHECK (captured_at_ms BETWEEN 0 AND 9007199254740991),
 -- JSONB text adds whitespace; HTTP metadata is separately bounded to16384B.
 shot jsonb NOT NULL CHECK (jsonb_typeof(shot)='object' AND octet_length(shot::text)<=32768),
 authority jsonb NOT NULL CHECK (jsonb_typeof(authority)='object' AND octet_length(authority::text)<=2048),
 image bytea NOT NULL CHECK (octet_length(image) BETWEEN 1 AND 60000),
 tile bytea NOT NULL CHECK (octet_length(tile) BETWEEN 1 AND 8000),
 mission_id varchar(100) NULL CHECK (mission_id ~ '^so\.photos\.m_[a-z0-9_]+$')
);
CREATE INDEX v2_so_album_owner ON v2_so_album(account_id,captured_at_ms,photo_id);
-- Claims outlive album deletion; a failed attempt also binds the photo's mission intent.
CREATE TABLE v2_so_claim (
 photo_id uuid PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 mission_id varchar(100) NOT NULL CHECK (mission_id ~ '^so\.photos\.m_[a-z0-9_]+$'),
 verdict jsonb NOT NULL CHECK (jsonb_typeof(verdict)='object' AND octet_length(verdict::text)<=2048)
);
CREATE INDEX v2_so_claim_owner ON v2_so_claim(account_id);

ALTER TABLE v2_so_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_so_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_so_reward ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_so_receipt ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_so_told_story ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_so_album ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_so_claim ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON v2_so_entry,v2_so_evidence,v2_so_reward,v2_so_receipt,v2_so_told_story,v2_so_album,v2_so_claim FROM PUBLIC;

-- eraseAccount tombstones, rather than deleting, accounts. UPDATE already owns
-- the account row lock; use the SAME account -> advisory order as every writer.
-- Schema-qualified dynamic names keep this narrow function independent of a
-- caller's search_path. It touches neither legacy marks nor other feature data.
CREATE FUNCTION v2_so_cleanup_tombstone() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status='deleted' AND OLD.status IS DISTINCT FROM NEW.status THEN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('v2so:' || NEW.id::text));
  EXECUTE format('DELETE FROM %I.v2_so_claim WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
  EXECUTE format('DELETE FROM %I.v2_so_album WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
  EXECUTE format('DELETE FROM %I.v2_so_receipt WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
  EXECUTE format('DELETE FROM %I.v2_so_told_story WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
  EXECUTE format('DELETE FROM %I.v2_so_reward WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
  EXECUTE format('DELETE FROM %I.v2_so_evidence WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
  EXECUTE format('DELETE FROM %I.v2_so_entry WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION v2_so_cleanup_tombstone() FROM PUBLIC;
CREATE TRIGGER v2_so_account_tombstone AFTER UPDATE OF status ON accounts
 FOR EACH ROW EXECUTE FUNCTION v2_so_cleanup_tombstone();
