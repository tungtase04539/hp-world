-- NX169: player history is independent of the current lot holder.
-- Totals are SUM(delta), so there is no second balance to drift from the receipts.
CREATE TABLE v2_player_rep_ledger (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  receipt_key text NOT NULL,
  lot_id text NOT NULL,
  zone text NOT NULL,
  delta integer NOT NULL CHECK (delta > 0),
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(account_id, receipt_key)
);
ALTER TABLE v2_player_rep_ledger ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON v2_player_rep_ledger FROM PUBLIC;
