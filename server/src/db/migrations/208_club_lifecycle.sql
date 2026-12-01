-- Archive clubs instead of cascading away other players' competition history.
ALTER TABLE game.clubs ADD COLUMN dissolved_at timestamptz;
DROP INDEX game.club_name_unique;
CREATE UNIQUE INDEX club_name_unique ON game.clubs(lower(name)) WHERE dissolved_at IS NULL;
ALTER TABLE game.club_events ADD COLUMN cancelled_at timestamptz;
CREATE TABLE game.club_dissolution (
 club_id uuid PRIMARY KEY REFERENCES game.clubs(id) ON DELETE CASCADE,
 actor uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 token uuid NOT NULL, ready_at timestamptz NOT NULL, expires_at timestamptz NOT NULL
);
ALTER TABLE game.club_dissolution ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON game.club_dissolution FROM PUBLIC;
