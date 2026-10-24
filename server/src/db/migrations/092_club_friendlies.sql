ALTER TABLE game.club_events ADD COLUMN opponent uuid REFERENCES game.clubs(id) ON DELETE SET NULL;
