-- G17b. Feature state only; follows the runner's public/game search_path.
CREATE TABLE v2_cup_team (
 id uuid PRIMARY KEY,
 week_key date NOT NULL,
 club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 creator_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 division text CHECK (division IN ('rookie','skilled','expert')),
 started_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE v2_cup_team_member (
 team_id uuid NOT NULL REFERENCES v2_cup_team(id) ON DELETE CASCADE,
 week_key date NOT NULL,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 ord smallint NOT NULL CHECK (ord BETWEEN 0 AND 3),
 joined_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (team_id,account_id), UNIQUE (team_id,ord), UNIQUE (week_key,account_id)
);
CREATE TABLE v2_cup_entry (
 id uuid PRIMARY KEY,
 week_key date NOT NULL,
 kind text NOT NULL CHECK (kind IN ('job','fishing','delivery_relay')),
 division text NOT NULL CHECK (division IN ('rookie','skilled','expert')),
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 club_joined_at timestamptz NOT NULL,
 identity_key text NOT NULL,
 team_id uuid REFERENCES v2_cup_team(id) ON DELETE CASCADE,
 registered_at timestamptz NOT NULL DEFAULT now(),
 job_id text,
 score numeric(12,4), score_at timestamptz,
 detail jsonb NOT NULL DEFAULT '{}'::jsonb,
 revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
 UNIQUE (week_key,kind,account_id), UNIQUE (week_key,kind,identity_key)
);
CREATE INDEX v2_cup_entry_window ON v2_cup_entry(week_key,kind,division);
CREATE TABLE v2_cup_chess (
 week_key date NOT NULL,
 division text NOT NULL CHECK (division IN ('rookie','skilled','expert')),
 tournament_id uuid NOT NULL UNIQUE REFERENCES game.club_tournaments(id) ON DELETE CASCADE,
 PRIMARY KEY (week_key,division)
);
CREATE TABLE v2_cup_settle (
 week_key date NOT NULL,
 kind text NOT NULL CHECK (kind IN ('job','fishing','chess','delivery_relay')),
 settled_at timestamptz NOT NULL,
 PRIMARY KEY (week_key,kind)
);
CREATE TABLE v2_cup_award (
 week_key date NOT NULL,
 kind text NOT NULL CHECK (kind IN ('job','fishing','chess','delivery_relay')),
 division text NOT NULL CHECK (division IN ('rookie','skilled','expert')),
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 place smallint NOT NULL CHECK (place BETWEEN 1 AND 3),
 title_id text NOT NULL,
 points integer NOT NULL CHECK (points >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (week_key,kind,division,account_id)
);
CREATE TABLE v2_cup_receipt (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id uuid NOT NULL,
 intent jsonb NOT NULL,
 result jsonb NOT NULL,
 PRIMARY KEY (account_id,request_id)
);
ALTER TABLE v2_cup_team ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_cup_team_member ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_cup_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_cup_chess ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_cup_settle ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_cup_award ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_cup_receipt ENABLE ROW LEVEL SECURITY;
