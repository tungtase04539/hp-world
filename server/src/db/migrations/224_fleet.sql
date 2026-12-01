-- G9FU: fleet-owned state only. Legacy economy_* ownership/rentals stay intact.
CREATE TABLE v2_fleet (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  licensed_at timestamptz NULL,
  level smallint NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 2),
  next_vehicle_id integer NOT NULL DEFAULT 1 CHECK (next_vehicle_id > 0),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0)
);
CREATE TABLE v2_fleet_vehicles (
  account_id uuid NOT NULL REFERENCES v2_fleet(account_id) ON DELETE CASCADE,
  vehicle_id text NOT NULL CHECK (vehicle_id ~ '^vehicle\.[1-9][0-9]{0,8}$'),
  kind text NOT NULL CHECK (kind IN ('motorbike','car','ba_gac','small_truck')),
  slot smallint NULL CHECK (slot BETWEEN 1 AND 4),
  tier smallint NOT NULL DEFAULT 0 CHECK (tier BETWEEN 0 AND 3),
  condition integer NOT NULL DEFAULT 100 CHECK (condition BETWEEN 0 AND 100),
  fuel numeric NOT NULL DEFAULT 0 CHECK (fuel >= 0 AND fuel <> 'NaN'::numeric AND fuel <> 'Infinity'::numeric),
  -- No fuel <= tank CHECK: G0 has not authored tank sizes.
  driver_until timestamptz NULL,
  CHECK (driver_until IS NULL OR slot IS NOT NULL),
  PRIMARY KEY (account_id, vehicle_id),
  UNIQUE (account_id, slot)
);
CREATE TABLE v2_fleet_receipts (
  account_id uuid NOT NULL REFERENCES v2_fleet(account_id) ON DELETE CASCADE,
  request_id text NOT NULL CHECK (request_id ~ '^[a-zA-Z0-9_-]{8,80}$'),
  intent jsonb NOT NULL CHECK (jsonb_typeof(intent) = 'object'),
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, request_id)
);
-- Temporary account-wide fleet till. I1/G11 replaces this with the shared
-- shops/fleet/services store, carrying BOTH balance and earned_passive forward.
CREATE TABLE v2_fleet_till (
  account_id uuid PRIMARY KEY REFERENCES v2_fleet(account_id) ON DELETE CASCADE,
  balance bigint NOT NULL DEFAULT 0 CHECK (balance BETWEEN 0 AND 350000),
  earned_day date NOT NULL,
  earned_passive bigint NOT NULL DEFAULT 0 CHECK (earned_passive BETWEEN 0 AND 350000),
  accrued_at timestamptz NOT NULL,
  remainder bigint NOT NULL DEFAULT 0 CHECK (remainder BETWEEN 0 AND 86399999)
);
ALTER TABLE v2_fleet ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_fleet_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_fleet_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_fleet_till ENABLE ROW LEVEL SECURITY;
