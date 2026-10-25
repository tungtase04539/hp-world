-- LD-LIFE1: runner applies search_path=game and its private-schema guard.
CREATE TABLE life_rooms (
  id text PRIMARY KEY,
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE life_progress (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  state jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE life_achievements (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  achievement text NOT NULL,
  value integer NOT NULL DEFAULT 1 CHECK(value > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(account_id,achievement)
);
CREATE TABLE life_receipts (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  request_id text NOT NULL,
  intent jsonb NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(account_id,request_id)
);
ALTER TABLE life_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE life_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE life_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE life_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON life_rooms,life_progress,life_achievements,life_receipts FROM PUBLIC;

-- Rooms contain transient account references; direct auth cascades must scrub these too.
CREATE FUNCTION life_forget_account() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='DELETE' OR NEW.status='deleted' THEN
    EXECUTE format('DELETE FROM %I.life_rooms WHERE state->''players'' ? $1 OR state->''seats'' ? $1',TG_TABLE_SCHEMA) USING OLD.id::text;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER life_forget_account AFTER DELETE OR UPDATE OF status ON accounts
FOR EACH ROW EXECUTE FUNCTION life_forget_account();
