-- Freeze the complete payout for each shared event. The older per-player rows remain for audit.
CREATE TABLE game.party_reward_event (
  event_id text PRIMARY KEY, amount integer NOT NULL,
  shares jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
