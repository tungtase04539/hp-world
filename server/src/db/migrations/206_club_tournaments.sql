-- FIN-BRACKET: independent from the other FIN packages; no applied SQL edits.
CREATE TABLE game.club_tournaments (
 id uuid PRIMARY KEY, club_id uuid REFERENCES game.clubs(id) ON DELETE SET NULL,
 name text NOT NULL, discipline text NOT NULL CHECK(discipline IN ('chess','shuttle','relay')),
 format text NOT NULL CHECK(format IN ('knockout','round_robin')),
 starts_at timestamptz NOT NULL, state text NOT NULL DEFAULT 'registration'
 CHECK(state IN ('registration','active','completed')), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE game.club_tournament_entries (
 id uuid PRIMARY KEY, tournament_id uuid NOT NULL REFERENCES game.club_tournaments(id) ON DELETE CASCADE,
 club_id uuid REFERENCES game.clubs(id) ON DELETE SET NULL,
 account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
 identity_key text, joined_at timestamptz NOT NULL, bracket text NOT NULL CHECK(bracket IN ('rookie','skilled','expert')),
 snapshot jsonb NOT NULL, claimed boolean NOT NULL DEFAULT false,
 UNIQUE(tournament_id,club_id), UNIQUE(tournament_id,account_id), UNIQUE(tournament_id,identity_key)
);
CREATE TABLE game.club_tournament_matches (
 id uuid PRIMARY KEY, tournament_id uuid NOT NULL REFERENCES game.club_tournaments(id) ON DELETE CASCADE,
 bracket text NOT NULL, round integer NOT NULL, slot integer NOT NULL,
 a uuid REFERENCES game.club_tournament_entries(id) ON DELETE SET NULL,
 b uuid REFERENCES game.club_tournament_entries(id) ON DELETE SET NULL,
 winner uuid REFERENCES game.club_tournament_entries(id) ON DELETE SET NULL,
 state text NOT NULL DEFAULT 'scheduled' CHECK(state IN ('scheduled','completed','bye')),
 starts_at timestamptz NOT NULL, attempt integer NOT NULL DEFAULT 0,
 score_a integer, score_b integer, event_id uuid REFERENCES game.club_events(id) ON DELETE SET NULL,
 UNIQUE(tournament_id,bracket,round,slot)
);
CREATE TABLE game.club_tournament_results (
 match_id uuid NOT NULL REFERENCES game.club_tournament_matches(id) ON DELETE CASCADE,
 attempt integer NOT NULL, winner uuid REFERENCES game.club_tournament_entries(id) ON DELETE SET NULL,
 score_a integer NOT NULL, score_b integer NOT NULL, source text NOT NULL UNIQUE,
 PRIMARY KEY(match_id,attempt)
);
ALTER TABLE game.club_events ADD COLUMN tournament_match_id uuid REFERENCES game.club_tournament_matches(id) ON DELETE SET NULL;
CREATE INDEX club_tournament_recent ON game.club_tournaments(starts_at DESC);
CREATE INDEX club_tournament_matches_lookup ON game.club_tournament_matches(tournament_id,bracket,round);
