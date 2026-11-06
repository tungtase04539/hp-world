-- G2: only feature-owned tables; existing jobs3 XP and contracts stay intact.
CREATE TABLE v2_jobs4_group (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  leader_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  job_id text NOT NULL CHECK (job_id ~ '^[a-z][a-z0-9_]{1,31}$'),
  party_id uuid NOT NULL,
  roles jsonb NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','running','done','cancelled')),
  seed text NOT NULL,
  quality numeric(4,3),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE TABLE v2_jobs4_task (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  task_id text NOT NULL CHECK (task_id ~ '^j4:[0-9a-f-]{36}$'),
  job_id text NOT NULL CHECK (job_id ~ '^[a-z][a-z0-9_]{1,31}$'),
  rank text NOT NULL CHECK (rank IN ('hoc_viec','tho','tho_ca','chu')),
  role text,
  group_id uuid REFERENCES v2_jobs4_group(id) ON DELETE SET NULL,
  seed text NOT NULL,
  task jsonb NOT NULL,
  status text NOT NULL DEFAULT 'offered' CHECK (status IN ('offered','accepted','done','expired','cancelled')),
  quality numeric(4,3),
  valid boolean,
  flags jsonb NOT NULL DEFAULT '[]'::jsonb,
  events_hash text,
  wage integer CHECK (wage >= 0),
  xp integer CHECK (xp >= 0),
  accepted_at timestamptz,
  played_minutes_start double precision NOT NULL DEFAULT 0 CHECK (played_minutes_start >= 0),
  finished_at timestamptz,
  expires_at timestamptz NOT NULL,
  revision bigint NOT NULL DEFAULT 0,
  accept_req_id integer,
  finish_req_id integer,
  min_duration_s double precision NOT NULL CHECK (min_duration_s >= 0),
  modifiers jsonb NOT NULL DEFAULT '[]'::jsonb,
  submitted_at timestamptz,
  evaluation jsonb,
  settlement_context jsonb,
  result jsonb,
  from_ms bigint,
  to_ms bigint,
  active_seconds double precision NOT NULL DEFAULT 0 CHECK (active_seconds >= 0),
  job_xp integer NOT NULL DEFAULT 0 CHECK (job_xp >= 0),
  talent_xp_mul double precision NOT NULL DEFAULT 1,
  u18_active boolean NOT NULL DEFAULT false,
  UNIQUE (account_id, task_id)
);
CREATE INDEX v2_jobs4_task_account_status ON v2_jobs4_task(account_id,status);
CREATE INDEX v2_jobs4_task_history ON v2_jobs4_task(account_id,job_id,finished_at);
CREATE UNIQUE INDEX v2_jobs4_task_live ON v2_jobs4_task(account_id,job_id) WHERE status IN ('offered','accepted');
CREATE UNIQUE INDEX v2_jobs4_task_accepted ON v2_jobs4_task(account_id) WHERE status='accepted';
CREATE TABLE v2_jobs4_group_member (
  group_id uuid NOT NULL REFERENCES v2_jobs4_group(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  role text NOT NULL,
  device_key text,
  task_id text,
  PRIMARY KEY (group_id,account_id),
  UNIQUE (group_id,role)
);
CREATE TABLE v2_job_xp (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  job_id text NOT NULL CHECK (job_id ~ '^[a-z][a-z0-9_]{1,31}$'),
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  level smallint NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 10),
  seeded_from_legacy boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id,job_id)
);
ALTER TABLE v2_jobs4_group ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_jobs4_task ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_jobs4_group_member ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_job_xp ENABLE ROW LEVEL SECURITY;
