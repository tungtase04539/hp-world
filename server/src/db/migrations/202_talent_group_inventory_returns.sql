ALTER TABLE game.talent_group_inventory_reservations
  ADD COLUMN IF NOT EXISTS pending_items jsonb NOT NULL DEFAULT '[]'::jsonb
  CHECK(jsonb_typeof(pending_items)='array');

CREATE INDEX IF NOT EXISTS talent_group_inventory_pending
  ON game.talent_group_inventory_reservations(account_id,state)
  WHERE pending_items <> '[]'::jsonb;
