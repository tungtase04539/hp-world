-- G0 cross-package identity and VN-day facts only; feature-owned tables start at 221.
-- Unqualified names deliberately follow the runner's public/game search_path.
CREATE TABLE v2_account (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  origin text NULL CHECK (origin IN ('sinh_vien','dan_chai','van_phong','tho_cang','bep_que','tai_xe')),
  v2_started_at timestamptz NULL,
  flags jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(flags) = 'object')
);
CREATE TABLE v2_day (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  vn_day date NOT NULL,
  played_s integer NOT NULL DEFAULT 0 CHECK (played_s >= 0),
  open_shop boolean NOT NULL DEFAULT false,
  u18_boost_s integer NOT NULL DEFAULT 0 CHECK (u18_boost_s >= 0),
  PRIMARY KEY (account_id, vn_day)
);
ALTER TABLE v2_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_day ENABLE ROW LEVEL SECURITY;
-- The existing game-schema guard adds FORCE RLS and its hp_game policy.
-- In public mode the migration/table owner retains the ordinary owner bypass.
