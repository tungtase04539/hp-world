-- Anti-cheat evidence. Raw movement is kept as one compressed object per account/hour;
-- PostgreSQL stores only compact verified events and derived features.
CREATE TABLE anticheat_events (
  event_id uuid PRIMARY KEY,
  account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
  session_key text,
  event_type text NOT NULL CHECK (event_type IN ('action','violation','session')),
  kind text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  zone text,
  object_id text,
  result text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX anticheat_events_account_time ON anticheat_events(account_id, occurred_at DESC);
CREATE INDEX anticheat_events_retention ON anticheat_events USING brin(occurred_at);

CREATE TABLE anticheat_features (
  id bigserial PRIMARY KEY,
  account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
  session_key text NOT NULL,
  started_at timestamptz NOT NULL,
  ended_at timestamptz NOT NULL,
  feature jsonb NOT NULL,
  score numeric(5,2) NOT NULL CHECK(score >= 0 AND score <= 100),
  category text NOT NULL CHECK(category IN ('hack','bot','normal','review')),
  reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(account_id, session_key)
);
CREATE INDEX anticheat_features_score ON anticheat_features(score DESC, ended_at DESC);
CREATE INDEX anticheat_features_account_time ON anticheat_features(account_id, ended_at DESC);
CREATE INDEX anticheat_features_retention ON anticheat_features USING brin(ended_at);

CREATE TABLE anticheat_traces (
  storage_key text PRIMARY KEY,
  account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
  hour timestamptz NOT NULL,
  bytes bigint NOT NULL CHECK(bytes >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX anticheat_traces_account_time ON anticheat_traces(account_id, hour DESC);

-- A compressed payload is a durable retry queue, not the event store. It is removed after Storage ACK.
CREATE TABLE anticheat_trace_queue (
  storage_key text PRIMARY KEY REFERENCES anticheat_traces(storage_key) ON DELETE CASCADE,
  account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  payload bytea NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE anticheat_storage_deletions (
  storage_key text PRIMARY KEY,
  bytes bigint NOT NULL DEFAULT 0 CHECK(bytes >= 0),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt timestamptz NOT NULL DEFAULT now()
);

-- Evidence is server-only.  No Supabase client role may read or write it; the
-- service role reaches it through the normal server connection as table owner.
ALTER TABLE anticheat_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE anticheat_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE anticheat_traces ENABLE ROW LEVEL SECURITY;
ALTER TABLE anticheat_trace_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE anticheat_storage_deletions ENABLE ROW LEVEL SECURITY;
ALTER TABLE anticheat_events FORCE ROW LEVEL SECURITY;
ALTER TABLE anticheat_features FORCE ROW LEVEL SECURITY;
ALTER TABLE anticheat_traces FORCE ROW LEVEL SECURITY;
ALTER TABLE anticheat_trace_queue FORCE ROW LEVEL SECURITY;
ALTER TABLE anticheat_storage_deletions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON anticheat_events, anticheat_features, anticheat_traces,
  anticheat_trace_queue, anticheat_storage_deletions FROM PUBLIC;
REVOKE ALL ON SEQUENCE anticheat_features_id_seq FROM PUBLIC;
DO $acl$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
    REVOKE ALL ON anticheat_events, anticheat_features, anticheat_traces,
      anticheat_trace_queue, anticheat_storage_deletions FROM anon;
    REVOKE ALL ON SEQUENCE anticheat_features_id_seq FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
    REVOKE ALL ON anticheat_events, anticheat_features, anticheat_traces,
      anticheat_trace_queue, anticheat_storage_deletions FROM authenticated;
    REVOKE ALL ON SEQUENCE anticheat_features_id_seq FROM authenticated;
  END IF;
END $acl$;
CREATE OR REPLACE FUNCTION queue_anticheat_trace_delete() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,game,public,pg_temp AS $$
BEGIN
  INSERT INTO anticheat_storage_deletions(storage_key, bytes)
    VALUES(OLD.storage_key, OLD.bytes) ON CONFLICT DO NOTHING;
  RETURN OLD;
END $$;
CREATE TRIGGER anticheat_trace_delete AFTER DELETE ON anticheat_traces
  FOR EACH ROW EXECUTE FUNCTION queue_anticheat_trace_delete();

-- The server calls this function on its normal retention timer; keeping it in the schema makes
-- the retention rule explicit for operators and migration review.
CREATE OR REPLACE FUNCTION anticheat_purge(cutoff_raw timestamptz, cutoff_score timestamptz)
RETURNS TABLE(events_deleted bigint, features_deleted bigint, traces_deleted bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,game,public,pg_temp AS $$
DECLARE e bigint; f bigint; t bigint;
BEGIN
  DELETE FROM anticheat_events WHERE occurred_at < cutoff_raw; GET DIAGNOSTICS e = ROW_COUNT;
  DELETE FROM anticheat_features WHERE ended_at < cutoff_score; GET DIAGNOSTICS f = ROW_COUNT;
  DELETE FROM anticheat_traces WHERE hour < cutoff_raw; GET DIAGNOSTICS t = ROW_COUNT;
  RETURN QUERY SELECT e, f, t;
END $$;
REVOKE ALL ON FUNCTION anticheat_purge(timestamptz, timestamptz) FROM PUBLIC;
DO $acl_fn$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN REVOKE ALL ON FUNCTION anticheat_purge(timestamptz, timestamptz) FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN REVOKE ALL ON FUNCTION anticheat_purge(timestamptz, timestamptz) FROM authenticated; END IF;
END $acl_fn$;

-- Account tombstones, direct Auth cascade, and the admin worker all erase this
-- evidence. Remote objects stay in a durable anonymous deletion outbox until ACK.
DO $erase$ BEGIN
 EXECUTE format($definition$
 CREATE FUNCTION %1$I.forget_anticheat_account() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,%1$I,pg_temp AS $body$
 BEGIN
  IF NEW.status='deleted' THEN
   DELETE FROM %1$I.anticheat_events WHERE account_id=NEW.id;
   DELETE FROM %1$I.anticheat_features WHERE account_id=NEW.id;
   DELETE FROM %1$I.anticheat_traces WHERE account_id=NEW.id;
  END IF;
  RETURN NEW;
 END $body$;
 $definition$,current_schema());
 EXECUTE format('ALTER FUNCTION %I.queue_anticheat_trace_delete() SET search_path=pg_catalog,%I,pg_temp',current_schema(),current_schema());
 EXECUTE format('ALTER FUNCTION %I.anticheat_purge(timestamptz,timestamptz) SET search_path=pg_catalog,%I,pg_temp',current_schema(),current_schema());
 IF current_schema()='game' AND EXISTS(SELECT FROM pg_roles WHERE rolname='hp_game') THEN
  GRANT EXECUTE ON FUNCTION anticheat_purge(timestamptz,timestamptz) TO hp_game;
 END IF;
END $erase$;
REVOKE ALL ON FUNCTION forget_anticheat_account(),queue_anticheat_trace_delete() FROM PUBLIC;
CREATE TRIGGER anticheat_account_tombstone AFTER UPDATE OF status ON accounts
 FOR EACH ROW EXECUTE FUNCTION forget_anticheat_account();

-- Expose only the project-wide Storage byte count, never object names or owners.
-- Local rehearsal has no storage schema and falls back to owned evidence bytes.
DO $usage$ BEGIN
 EXECUTE format($definition$
 CREATE FUNCTION %1$I.anticheat_storage_bytes() RETURNS bigint
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,%1$I,pg_temp AS $body$
 DECLARE n bigint;
 BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
   EXECUTE 'SELECT COALESCE(sum(CASE WHEN metadata->>''size'' ~ ''^[0-9]{1,16}$'' THEN (metadata->>''size'')::bigint ELSE 0 END),0)::bigint FROM storage.objects' INTO n;
   RETURN n;
  END IF;
  SELECT (SELECT COALESCE(sum(bytes),0) FROM %1$I.anticheat_traces)
       + (SELECT COALESCE(sum(bytes),0) FROM %1$I.anticheat_storage_deletions) INTO n;
  RETURN n;
 END $body$;
 $definition$,current_schema());
 REVOKE ALL ON FUNCTION anticheat_storage_bytes() FROM PUBLIC;
 IF current_schema()='game' AND EXISTS(SELECT FROM pg_roles WHERE rolname='hp_game') THEN
  GRANT EXECUTE ON FUNCTION anticheat_storage_bytes() TO hp_game;
 END IF;
END $usage$;
