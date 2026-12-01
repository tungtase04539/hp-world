-- G18: additive origin choice and durable choice-relative played days.
-- Follow the runner's public/game search_path; existing player rows are untouched.
CREATE TABLE v2_origin (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  origin text NOT NULL CHECK (origin IN ('sinh_vien','dan_chai','van_phong','tho_cang','bep_que','tai_xe')),
  chosen_at timestamptz NOT NULL,
  legacy_account boolean NOT NULL,
  base_used_s integer NOT NULL CHECK (base_used_s >= 0),
  items jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array'),
  bonus_expired_at timestamptz NULL,
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0)
);
CREATE TABLE v2_origin_days (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  vn_day date NOT NULL,
  seconds integer NOT NULL CHECK (seconds >= 0),
  PRIMARY KEY (account_id, vn_day)
);
-- RLS has no CREATE TABLE clause in PostgreSQL. As in 220, enable it on
-- these two NEW tables only; the runner adds FORCE/policy in the game schema.
ALTER TABLE v2_origin ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_origin_days ENABLE ROW LEVEL SECURITY;
