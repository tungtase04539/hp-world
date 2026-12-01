-- Private souvenir album. No location/reward authority is derived from this table.
CREATE TABLE tour_stamps (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 stamp_id text NOT NULL CHECK(length(stamp_id)<=64),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,stamp_id)
);
