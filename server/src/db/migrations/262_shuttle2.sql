-- DACAU2A: replay authority. No client RLS policies or public privileges.
CREATE TABLE shuttle_progress (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 level smallint NOT NULL CHECK(level BETWEEN 1 AND 10),
 bits smallint NOT NULL DEFAULT 0 CHECK(bits BETWEEN 0 AND 7),
 best jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(best)='object' AND octet_length(best::text)<=1024),
 first_clear_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,level)
);
CREATE TABLE shuttle_runs (
 run_id uuid PRIMARY KEY, account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id varchar(80) NOT NULL CHECK(length(request_id) BETWEEN 8 AND 80),
 level varchar(8) NOT NULL CHECK(level IN ('1','2','3','4','5','6','7','8','9','10','free','daily')),
 seed bigint NOT NULL CHECK(seed BETWEEN 0 AND 4294967295),
 window_pct real NOT NULL CHECK(window_pct BETWEEN 0 AND .25),
 assist boolean NOT NULL DEFAULT false, offset_ms smallint NOT NULL DEFAULT 0 CHECK(offset_ms BETWEEN -80 AND 80),
 started_at timestamptz NOT NULL, sim_ms integer NOT NULL DEFAULT 0 CHECK(sim_ms BETWEEN 0 AND 1800000),
 finished_at timestamptz,
 result jsonb CHECK(jsonb_typeof(result)='object' AND octet_length(result::text)<=4096),
 UNIQUE(account_id,request_id), CHECK((finished_at IS NULL AND result IS NULL) OR finished_at IS NOT NULL)
);
CREATE UNIQUE INDEX shuttle_runs_open ON shuttle_runs(account_id) WHERE finished_at IS NULL;
CREATE TABLE shuttle_free (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 best integer NOT NULL DEFAULT 0 CHECK(best BETWEEN 0 AND 10000000),
 best_streak integer NOT NULL DEFAULT 0 CHECK(best_streak BETWEEN 0 AND 2000), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE shuttle_stats (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 kicks integer NOT NULL DEFAULT 0 CHECK(kicks>=0), perfect integer NOT NULL DEFAULT 0 CHECK(perfect BETWEEN 0 AND kicks),
 err_count bigint NOT NULL DEFAULT 0 CHECK(err_count>=0), err_sum double precision NOT NULL DEFAULT 0,
 err_square_sum double precision NOT NULL DEFAULT 0 CHECK(err_square_sum>=0),
 early_hits bigint NOT NULL DEFAULT 0 CHECK(early_hits>=0), late_hits bigint NOT NULL DEFAULT 0 CHECK(late_hits>=0),
 flagged_at timestamptz
);
CREATE TABLE shuttle_daily (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, day date NOT NULL,
 template smallint NOT NULL CHECK(template BETWEEN 0 AND 11), attempts smallint NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3),
 best integer NOT NULL DEFAULT 0 CHECK(best>=0), rewarded boolean NOT NULL DEFAULT false, PRIMARY KEY(account_id,day)
);
CREATE INDEX shuttle_daily_day_best ON shuttle_daily(day,best DESC);
CREATE TABLE shuttle_duo_log (
 match_id uuid PRIMARY KEY, day date NOT NULL, mode varchar(8) NOT NULL CHECK(mode IN ('rally','net')),
 a uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, b uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 winner uuid REFERENCES accounts(id) ON DELETE CASCADE,
 score jsonb NOT NULL CHECK(jsonb_typeof(score)='object' AND octet_length(score::text)<=512),
 rewarded_a boolean NOT NULL DEFAULT false, rewarded_b boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(a<>b), CHECK(winner IS NULL OR winner=a OR winner=b)
);
CREATE INDEX shuttle_duo_a_day ON shuttle_duo_log(a,day);
CREATE INDEX shuttle_duo_b_day ON shuttle_duo_log(b,day);
ALTER TABLE shuttle_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE shuttle_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE shuttle_free ENABLE ROW LEVEL SECURITY;
ALTER TABLE shuttle_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE shuttle_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE shuttle_duo_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON shuttle_progress,shuttle_runs,shuttle_free,shuttle_stats,shuttle_daily,shuttle_duo_log FROM PUBLIC;
