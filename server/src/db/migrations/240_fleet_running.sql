-- G9r: extend fleet-owned rows; RLS is already enabled by 224.
ALTER TABLE v2_fleet_vehicles
  ADD COLUMN IF NOT EXISTS odometer_m bigint NOT NULL DEFAULT 0 CHECK (odometer_m >= 0),
  ADD COLUMN IF NOT EXISTS wear_carry numeric NOT NULL DEFAULT 0 CHECK (wear_carry >= 0 AND wear_carry < 1 AND wear_carry <> 'NaN'::numeric),
  ADD COLUMN IF NOT EXISTS used_at timestamptz NULL;
ALTER TABLE v2_fleet ADD COLUMN IF NOT EXISTS free_repair_day date NULL;

-- One-time backfill under migrate's receipt: pre-G9r vehicles could never be
-- fuelled. No fuel <= tank CHECK: the G9 running table remains owner-tunable.
UPDATE v2_fleet_vehicles
SET fuel = CASE kind WHEN 'car' THEN 300 WHEN 'small_truck' THEN 300 ELSE 120 END
WHERE fuel = 0 AND odometer_m = 0;
