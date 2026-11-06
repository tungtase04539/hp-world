-- G21 bookkeeping only. Player data is moved exclusively by the operator script.
-- Follow the migration runner's public/game search_path, as in migration 220.
CREATE TABLE v2_migrate_run (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 started_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz NULL,
 status text NOT NULL CHECK (status IN ('running','done','failed','rolled_back')),
 script_version text NOT NULL,
 plan_digest text NOT NULL,
 counts jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE UNIQUE INDEX v2_migrate_one_running ON v2_migrate_run(status) WHERE status='running';

-- No names, coordinates, source rows or other personal text: keys and hashes only.
CREATE TABLE v2_migrate_receipt (
 run_id uuid NOT NULL REFERENCES v2_migrate_run(id),
 step text NOT NULL CHECK (step IN ('jobs_xp','homes','quan_cart','so_legacy')),
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 source_digest text NOT NULL,
 written jsonb NOT NULL CHECK (jsonb_typeof(written)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (run_id,step,account_id)
);
CREATE UNIQUE INDEX v2_migrate_quan_once ON v2_migrate_receipt(account_id) WHERE step='quan_cart';
ALTER TABLE v2_migrate_run ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_migrate_receipt ENABLE ROW LEVEL SECURITY;
