-- Cosmetic visit receipts only. No wallet, inventory or talent XP source.
CREATE TABLE history7_receipts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 shot_id text NOT NULL CHECK(shot_id IN ('opera-front','opera-side','opera-time')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,shot_id)
);
