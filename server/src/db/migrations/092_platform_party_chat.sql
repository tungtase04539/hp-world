CREATE TABLE game.party_chat (
  id bigserial PRIMARY KEY,
  party_id uuid NOT NULL REFERENCES game.party(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  text text NOT NULL, flagged boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX party_chat_recent ON game.party_chat(party_id,id DESC);
