-- KF1b owns replay receipts, feat facts and qualifying models only.
CREATE TABLE v2_kf1_kite_flight (
 flight_id uuid PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id uuid NOT NULL,
 session_key varchar(160) NOT NULL CHECK (length(session_key)>0),
 spot_id varchar(80) NOT NULL,
 kite_item varchar(80) NOT NULL,
 model_id varchar(100) NOT NULL,
 anchor_x double precision NOT NULL,
 anchor_y double precision NOT NULL,
 anchor_z double precision NOT NULL,
 t0 bigint NOT NULL CHECK (t0 BETWEEN 0 AND 9007199254740991),
 ended_at timestamptz,
 policy_version integer NOT NULL CHECK (policy_version=1),
 environment jsonb NOT NULL CHECK (jsonb_typeof(environment)='object' AND octet_length(environment::text)<=1024),
 trace_hash char(64) CHECK (trace_hash ~ '^[0-9a-f]{64}$'),
 verdict jsonb CHECK (jsonb_typeof(verdict)='object' AND octet_length(verdict::text)<=2048),
 UNIQUE(account_id,request_id),
 UNIQUE(account_id,flight_id),
 CHECK ((ended_at IS NULL AND verdict IS NULL AND trace_hash IS NULL) OR (ended_at IS NOT NULL AND verdict IS NOT NULL))
);
CREATE UNIQUE INDEX v2_kf1_kite_open ON v2_kf1_kite_flight(account_id) WHERE ended_at IS NULL;
CREATE INDEX v2_kf1_kite_spot_time ON v2_kf1_kite_flight(spot_id,t0);
CREATE TABLE v2_kf1_kite_feat (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 entry_id varchar(100) NOT NULL CHECK (entry_id ~ '^so\.dieu\.dt(0[1-9]|10)$'),
 flight_id uuid NOT NULL,
 earned_at bigint NOT NULL CHECK (earned_at BETWEEN 0 AND 9007199254740991),
 so_pending boolean NOT NULL,
 PRIMARY KEY(account_id,entry_id),
 FOREIGN KEY(account_id,flight_id) REFERENCES v2_kf1_kite_flight(account_id,flight_id) ON DELETE CASCADE
);
CREATE TABLE v2_kf1_kite_model (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 model_id varchar(100) NOT NULL,
 first_flight uuid NOT NULL,
 PRIMARY KEY(account_id,model_id),
 FOREIGN KEY(account_id,first_flight) REFERENCES v2_kf1_kite_flight(account_id,flight_id) ON DELETE CASCADE
);
ALTER TABLE v2_kf1_kite_flight ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_kf1_kite_feat ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_kf1_kite_model ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON v2_kf1_kite_flight,v2_kf1_kite_feat,v2_kf1_kite_model FROM PUBLIC;

-- Receipt authority and a closed result are immutable, including failed ends.
CREATE FUNCTION v2_kf1_kite_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (to_jsonb(NEW)-'ended_at'-'trace_hash'-'verdict') IS DISTINCT FROM
    (to_jsonb(OLD)-'ended_at'-'trace_hash'-'verdict') OR OLD.ended_at IS NOT NULL THEN
  RAISE EXCEPTION 'immutable_kite_flight';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION v2_kf1_kite_immutable() FROM PUBLIC;
CREATE TRIGGER v2_kf1_kite_immutable BEFORE UPDATE ON v2_kf1_kite_flight
 FOR EACH ROW EXECUTE FUNCTION v2_kf1_kite_immutable();

-- Tombstone and writers both acquire accounts first. No cross-package writes.
CREATE FUNCTION v2_kf1_kite_cleanup() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.status='deleted' AND OLD.status IS DISTINCT FROM NEW.status THEN
  EXECUTE format('DELETE FROM %I.v2_kf1_kite_feat WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
  EXECUTE format('DELETE FROM %I.v2_kf1_kite_model WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
  EXECUTE format('DELETE FROM %I.v2_kf1_kite_flight WHERE account_id=$1',TG_TABLE_SCHEMA) USING NEW.id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION v2_kf1_kite_cleanup() FROM PUBLIC;
CREATE TRIGGER v2_kf1_kite_tombstone AFTER UPDATE OF status ON accounts
 FOR EACH ROW EXECUTE FUNCTION v2_kf1_kite_cleanup();
