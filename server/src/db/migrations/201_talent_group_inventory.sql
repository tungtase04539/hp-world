CREATE TABLE IF NOT EXISTS game.talent_group_inventory_reservations(
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 reservation_id text NOT NULL, items jsonb NOT NULL CHECK(jsonb_typeof(items)='array'), state text NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','consumed','released')),
 PRIMARY KEY(account_id,reservation_id),
 created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS talent_group_inventory_account ON game.talent_group_inventory_reservations(account_id,state);
