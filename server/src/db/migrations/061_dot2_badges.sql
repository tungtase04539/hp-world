-- 061_dot2_badges.sql — Đợt 2 D2-9 (DOT2_SPEC §2.10): badges imported ONCE from the old client progress blob.
-- Decoration only (§0.1): badge ids + the day they were granted. No money, no items, no trust, never on the name tag.
CREATE TABLE IF NOT EXISTS account_badges (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  badge      text NOT NULL CHECK (badge ~ '^[a-z0-9_]{2,32}$'),
  at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, badge)
);
-- The one-shot import guard: NULL = never imported. eraseAccount() sets it back to NULL on the tombstone.
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS badges_imported_at timestamptz;
