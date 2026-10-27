-- Preserve tournament history while closing play/rewards after a club dissolves.
ALTER TABLE game.club_tournaments DROP CONSTRAINT club_tournaments_state_check;
ALTER TABLE game.club_tournaments ADD CONSTRAINT club_tournaments_state_check
 CHECK(state IN ('registration','active','completed','cancelled'));
