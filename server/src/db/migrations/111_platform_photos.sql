CREATE TABLE game.player_photo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  image bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX player_photo_owner ON game.player_photo(account_id,created_at DESC);
ALTER TABLE game.profile ADD CONSTRAINT profile_photo_owner_fk FOREIGN KEY (photo_id) REFERENCES game.player_photo(id) ON DELETE SET NULL;
