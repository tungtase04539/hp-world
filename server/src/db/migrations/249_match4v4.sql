-- Reserved by the orchestrator. Public/private server schema follows migration 245.
CREATE TABLE match4v4_matches (
 id uuid PRIMARY KEY, channel integer NOT NULL, slot smallint NOT NULL CHECK(slot BETWEEN 0 AND 1),
 mode smallint NOT NULL CHECK(mode IN (1,2)), started_at timestamptz NOT NULL, ended_at timestamptz NOT NULL,
 winner smallint NOT NULL CHECK(winner BETWEEN -1 AND 1), score jsonb NOT NULL, aborted boolean NOT NULL DEFAULT false
);
CREATE TABLE match4v4_players (
 match_id uuid NOT NULL REFERENCES match4v4_matches(id) ON DELETE CASCADE,
 seat smallint NOT NULL CHECK(seat BETWEEN 0 AND 7), account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
 team smallint NOT NULL CHECK(team IN (0,1)), npc boolean NOT NULL, outcome text NOT NULL,
 reward integer NOT NULL DEFAULT 0 CHECK(reward BETWEEN 0 AND 2000), left_early boolean NOT NULL DEFAULT false,
 flagged text, net jsonb NOT NULL DEFAULT '{}', PRIMARY KEY(match_id,seat)
);
CREATE INDEX match4v4_players_account ON match4v4_players(account_id,match_id);
CREATE TABLE match4v4_praise (
 match_id uuid NOT NULL REFERENCES match4v4_matches(id) ON DELETE CASCADE,
 from_account uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 to_account uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 kind smallint NOT NULL CHECK(kind BETWEEN 1 AND 3), created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(match_id,from_account,to_account), CHECK(from_account<>to_account)
);
CREATE TABLE match4v4_profile (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 plays jsonb NOT NULL DEFAULT '{"tug":0,"penalty":0}',
 calib_touch_ms smallint CHECK(calib_touch_ms BETWEEN -120 AND 120),
 calib_key_ms smallint CHECK(calib_key_ms BETWEEN -120 AND 120), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE match4v4_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE match4v4_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE match4v4_praise ENABLE ROW LEVEL SECURITY;
ALTER TABLE match4v4_profile ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON match4v4_matches,match4v4_players,match4v4_praise,match4v4_profile FROM PUBLIC;
