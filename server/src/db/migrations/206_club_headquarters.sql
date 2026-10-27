-- FIN-HQ: private, persistent Club interiors; no client database policies.
CREATE TABLE game.club_hq_layout (
 club_id uuid PRIMARY KEY REFERENCES game.clubs(id) ON DELETE CASCADE,
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 theme text NOT NULL, items jsonb NOT NULL DEFAULT '[]',
 CHECK(jsonb_typeof(items)='array' AND jsonb_array_length(items)<=20)
);
CREATE TABLE game.club_hq_guests (
 club_id uuid NOT NULL REFERENCES game.clubs(id) ON DELETE CASCADE,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 invited_by uuid REFERENCES accounts(id) ON DELETE SET NULL,
 expires_at timestamptz NOT NULL,
 PRIMARY KEY(club_id,account_id)
);
ALTER TABLE game.club_hq_layout ENABLE ROW LEVEL SECURITY;
ALTER TABLE game.club_hq_guests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON game.club_hq_layout,game.club_hq_guests FROM PUBLIC;
-- A whole Club (up to 50 members) and ten invited guests share ONE room.
ALTER TABLE game.interior_rooms DROP CONSTRAINT interior_rooms_capacity_check;
ALTER TABLE game.interior_rooms ADD CONSTRAINT interior_rooms_capacity_check CHECK(capacity BETWEEN 1 AND 100);
