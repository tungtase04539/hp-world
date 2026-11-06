-- G7 private homes. Never alter the legacy home/access/presence tables.
CREATE TABLE game.v2_home_owned (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 house_id text NOT NULL CHECK(house_id IN ('ward_bed','room','apartment','townhouse')),
 hold text NOT NULL CHECK(hold IN ('rent','buy','legacy_free','free')),
 price_paid bigint NOT NULL DEFAULT 0 CHECK(price_paid>=0),
 acquired_at timestamptz NOT NULL DEFAULT now(),
 guest_limit integer CHECK(guest_limit>=0),
 PRIMARY KEY(account_id,house_id)
);
CREATE TABLE game.v2_home_active (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 house_id text NOT NULL,
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 FOREIGN KEY(account_id,house_id) REFERENCES game.v2_home_owned(account_id,house_id) ON DELETE CASCADE
);
CREATE TABLE game.v2_home_layout (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 house_id text NOT NULL,
 layout jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(layout)='array'),
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 PRIMARY KEY(account_id,house_id),
 FOREIGN KEY(account_id,house_id) REFERENCES game.v2_home_owned(account_id,house_id) ON DELETE CASCADE
);
CREATE TABLE game.v2_home_furniture (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 item_id text NOT NULL,
 qty bigint NOT NULL CHECK(qty>=0),
 PRIMARY KEY(account_id,item_id)
);
CREATE TABLE game.v2_home_starters (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 house_id text NOT NULL CHECK(house_id IN ('ward_bed','room','apartment','townhouse')),
 PRIMARY KEY(account_id,house_id)
);
CREATE TABLE game.v2_home_receipts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id uuid NOT NULL,
 intent jsonb NOT NULL CHECK(jsonb_typeof(intent)='object'),
 result jsonb NOT NULL CHECK(jsonb_typeof(result)='object'),
 PRIMARY KEY(account_id,request_id)
);
CREATE TABLE game.v2_home_presence (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 cell text NOT NULL
);
-- Q4: no price, wallet debit or inventory rewrite. The active row marks a v2
-- account so later G21 backfills cannot grant an apartment to a new v2 ward user.
INSERT INTO game.v2_home_owned(account_id,house_id,hold,price_paid)
 SELECT account_id,'apartment','legacy_free',0 FROM game.homes ON CONFLICT DO NOTHING;
INSERT INTO game.v2_home_layout(account_id,house_id,layout,revision)
 SELECT account_id,'apartment',layout,revision FROM game.homes ON CONFLICT DO NOTHING;
INSERT INTO game.v2_home_active(account_id,house_id,revision)
 SELECT account_id,'apartment',revision FROM game.homes ON CONFLICT DO NOTHING;
ALTER TABLE game.v2_home_owned ENABLE ROW LEVEL SECURITY;
ALTER TABLE game.v2_home_active ENABLE ROW LEVEL SECURITY;
ALTER TABLE game.v2_home_layout ENABLE ROW LEVEL SECURITY;
ALTER TABLE game.v2_home_furniture ENABLE ROW LEVEL SECURITY;
ALTER TABLE game.v2_home_starters ENABLE ROW LEVEL SECURITY;
ALTER TABLE game.v2_home_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE game.v2_home_presence ENABLE ROW LEVEL SECURITY;
