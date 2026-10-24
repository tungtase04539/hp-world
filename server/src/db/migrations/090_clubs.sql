-- D10: schema-qualified, forward-only; runner works with remote Postgres too.
CREATE SCHEMA IF NOT EXISTS game;
CREATE TABLE game.clubs (
 id uuid PRIMARY KEY, name text NOT NULL, description text NOT NULL DEFAULT '',
 badge jsonb NOT NULL, points integer NOT NULL DEFAULT 0 CHECK(points>=0),
 level integer NOT NULL DEFAULT 1 CHECK(level BETWEEN 1 AND 10),
 fund integer NOT NULL DEFAULT 0 CHECK(fund>=0), headquarters text UNIQUE,
 lease_until timestamptz, notice text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX club_name_unique ON game.clubs(lower(name));
CREATE TABLE game.club_members (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 role text NOT NULL CHECK(role IN ('leader','deputy','officer','member')),
 joined_at timestamptz NOT NULL DEFAULT now(), active_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX club_one_leader ON game.club_members(club_id) WHERE role='leader';
CREATE INDEX club_roster ON game.club_members(club_id);
CREATE TABLE game.club_merit (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 balance integer NOT NULL DEFAULT 0 CHECK(balance>=0)
);
CREATE TABLE game.club_requests (
 club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('invite','apply')), expires_at timestamptz NOT NULL,
 PRIMARY KEY(club_id,account_id,kind)
);
CREATE TABLE game.club_receipts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id uuid NOT NULL, fingerprint text NOT NULL, result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(account_id,request_id)
);
CREATE TABLE game.club_ledger (
 id bigserial PRIMARY KEY, club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 account_id uuid REFERENCES accounts(id) ON DELETE SET NULL, currency text NOT NULL CHECK(currency IN ('fund','merit','points')),
 amount integer NOT NULL, balance integer NOT NULL CHECK(balance>=0), source text NOT NULL,
 event_key text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE game.club_log (
 id bigserial PRIMARY KEY, club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 actor uuid REFERENCES accounts(id) ON DELETE SET NULL, action text NOT NULL, detail jsonb NOT NULL DEFAULT '{}',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX club_log_recent ON game.club_log(club_id,id DESC);
CREATE TABLE game.club_items (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 item_id text NOT NULL, badge jsonb NOT NULL, acquired_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,item_id)
);
CREATE TABLE game.club_events (
 id uuid PRIMARY KEY, club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 kind text NOT NULL, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
 ranked boolean NOT NULL, season integer NOT NULL, settled boolean NOT NULL DEFAULT false,
 CHECK(ends_at>starts_at)
);
CREATE INDEX club_event_schedule ON game.club_events(starts_at);
CREATE TABLE game.club_entries (
 event_id uuid NOT NULL REFERENCES game.club_events(id) ON DELETE CASCADE,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 identity_key text, progress jsonb NOT NULL DEFAULT '{}', score integer NOT NULL DEFAULT 0,
 finished boolean NOT NULL DEFAULT false, PRIMARY KEY(event_id,account_id), UNIQUE(event_id,identity_key)
);
CREATE TABLE game.club_votes (
 event_id uuid NOT NULL REFERENCES game.club_events(id) ON DELETE CASCADE,
 voter_key text NOT NULL, account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 candidate uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 PRIMARY KEY(event_id,voter_key)
);
CREATE TABLE game.club_weekly (
 club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 week integer NOT NULL, account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 job_id uuid NOT NULL UNIQUE, PRIMARY KEY(club_id,week,job_id)
);
CREATE TABLE game.club_seasons (
 season integer NOT NULL, club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 score integer NOT NULL DEFAULT 0 CHECK(score>=0), rewarded boolean NOT NULL DEFAULT false,
 PRIMARY KEY(season,club_id)
);
CREATE TABLE game.club_reports (
 id uuid PRIMARY KEY, club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 reporter uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, reason text NOT NULL,
 status text NOT NULL DEFAULT 'open', created_at timestamptz NOT NULL DEFAULT now()
);
