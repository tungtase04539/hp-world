-- G8: durable exclusive lots, account-owned level, queue and settlement identities.
CREATE TABLE v2_shop4_accounts (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 level integer NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 4),
 data jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(data)='object'),
 cart_serial bigint NOT NULL DEFAULT 0 CHECK (cart_serial BETWEEN 0 AND 9007199254740991)
);
CREATE TABLE v2_shop4_lots (
 lot_id text PRIMARY KEY CHECK (lot_id ~ '^lot\.(k[1-8]|ring_[ab])\.[a-z0-9_]+$'),
 kind text NOT NULL CHECK (kind IN ('front','stall','cart')),
 zone text NOT NULL,
 claim_serial bigint NOT NULL DEFAULT 0 CHECK (claim_serial BETWEEN 0 AND 9007199254740991),
 UNIQUE(lot_id,kind)
);
CREATE TABLE v2_shop4_holders (
 lot_id text PRIMARY KEY,
 kind text NOT NULL CHECK (kind IN ('front','stall','cart')),
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 hold text NOT NULL CHECK (hold IN ('buy','rent')),
 purchase_price bigint NOT NULL CHECK (purchase_price >= 0),
 purchase_key text NOT NULL UNIQUE,
 claim_serial bigint NOT NULL CHECK (claim_serial > 0),
 acquired_day date NOT NULL,
 last_open_day date NOT NULL,
 open boolean NOT NULL DEFAULT false,
 till bigint NOT NULL DEFAULT 0 CHECK (till >= 0),
 data jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(data)='object'),
 FOREIGN KEY(lot_id,kind) REFERENCES v2_shop4_lots(lot_id,kind) ON DELETE CASCADE,
 CHECK ((hold='rent' AND purchase_price=0) OR hold='buy')
);
CREATE UNIQUE INDEX v2_shop4_one_front ON v2_shop4_holders(account_id) WHERE kind='front';
CREATE UNIQUE INDEX v2_shop4_one_stall ON v2_shop4_holders(account_id) WHERE kind='stall';
CREATE TABLE v2_shop4_queue (
 zone text NOT NULL,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 device_id text NOT NULL,
 position integer NOT NULL CHECK(position>0),
 joined_at bigint NOT NULL,
 PRIMARY KEY(zone,account_id), UNIQUE(zone,device_id), UNIQUE(zone,position)
);
CREATE TABLE v2_shop4_offers (
 lot_id text PRIMARY KEY REFERENCES v2_shop4_lots(lot_id) ON DELETE CASCADE,
 account_id uuid NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
 zone text NOT NULL,
 offered_at bigint NOT NULL,
 expires_at bigint NOT NULL CHECK(expires_at>offered_at)
);
CREATE TABLE v2_shop4_storage (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 lot_id text NOT NULL REFERENCES v2_shop4_lots(lot_id) ON DELETE CASCADE,
 claim_serial bigint NOT NULL,
 decor jsonb NOT NULL CHECK(jsonb_typeof(decor)='array'),
 stock jsonb NOT NULL CHECK(jsonb_typeof(stock)='array'),
 PRIMARY KEY(lot_id,claim_serial)
);
CREATE TABLE v2_shop4_reclaim_runs (
 lot_id text NOT NULL REFERENCES v2_shop4_lots(lot_id) ON DELETE CASCADE,
 vn_day date NOT NULL,
 claim_serial bigint NOT NULL,
 PRIMARY KEY(lot_id,vn_day)
);
CREATE TABLE v2_shop4_notices (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 lot_id text NOT NULL REFERENCES v2_shop4_lots(lot_id) ON DELETE CASCADE,
 notice_key text NOT NULL,
 vn_day date NOT NULL,
 marker integer NOT NULL CHECK(marker>0),
 PRIMARY KEY(lot_id,notice_key)
);
CREATE TABLE v2_shop4_open_days (
 lot_id text NOT NULL REFERENCES v2_shop4_lots(lot_id) ON DELETE CASCADE,
 vn_day date NOT NULL,
 claim_serial bigint NOT NULL,
 cost bigint NOT NULL CHECK(cost>=0),
 PRIMARY KEY(lot_id,vn_day,claim_serial)
);
CREATE TABLE v2_shop4_commands (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id text NOT NULL,
 intent jsonb NOT NULL,
 result jsonb NOT NULL,
 PRIMARY KEY(account_id,request_id)
);
CREATE TABLE v2_shop4_shifts (
 shift_id text PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 lot_id text NOT NULL REFERENCES v2_shop4_lots(lot_id) ON DELETE CASCADE,
 claim_serial bigint NOT NULL,
 job_id text NOT NULL,
 started_at bigint NOT NULL,
 finished boolean NOT NULL DEFAULT false,
 task jsonb NOT NULL,
 last_seen_at bigint NOT NULL,
 afk_ms bigint NOT NULL DEFAULT 0 CHECK(afk_ms>=0)
);
CREATE UNIQUE INDEX v2_shop4_one_shift ON v2_shop4_shifts(account_id) WHERE NOT finished;
CREATE TABLE v2_shop4_settlements (
 ledger_key text PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 lot_id text NOT NULL REFERENCES v2_shop4_lots(lot_id) ON DELETE CASCADE,
 purchase_key text NOT NULL,
 source text NOT NULL CHECK(source IN ('front_refund','till_collect')),
 amount bigint NOT NULL CHECK(amount>0),
 paid boolean NOT NULL DEFAULT false
);
-- G11 owns the shared passive counter. Shop-specific per-day usage never resets on collect.
CREATE TABLE v2_shop4_passive_days (
 lot_id text NOT NULL REFERENCES v2_shop4_lots(lot_id) ON DELETE CASCADE,
 vn_day date NOT NULL,
 amount bigint NOT NULL DEFAULT 0 CHECK(amount>=0),
 PRIMARY KEY(lot_id,vn_day)
);
ALTER TABLE v2_shop4_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_holders ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_storage ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_reclaim_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_open_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_commands ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_shop4_passive_days ENABLE ROW LEVEL SECURITY;
