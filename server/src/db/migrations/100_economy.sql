-- D1 uses the shared runner/search_path (D14: game), never public-qualified tables.
ALTER TABLE characters DROP CONSTRAINT characters_rp_outfit_check;
ALTER TABLE characters ADD CONSTRAINT characters_rp_outfit_check CHECK(rp_outfit BETWEEN 0 AND 12 OR rp_outfit BETWEEN 32 AND 39);
ALTER TABLE characters ADD COLUMN rp_revision bigint NOT NULL DEFAULT 0 CHECK(rp_revision>=0);
CREATE TABLE economy_items (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 item_id text NOT NULL, acquired_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,item_id)
);
CREATE TABLE economy_vehicles (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 vehicle_id text NOT NULL, owned boolean NOT NULL DEFAULT false,
 rent_until timestamptz, tier smallint NOT NULL DEFAULT 0 CHECK(tier BETWEEN 0 AND 3),
 PRIMARY KEY(account_id,vehicle_id), CHECK(owned OR tier=0)
);
CREATE TABLE economy_wheels (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 theme text NOT NULL CHECK(theme IN ('phuong','bien','pho','hoi')),
 misses smallint NOT NULL DEFAULT 0 CHECK(misses BETWEEN 0 AND 49),
 PRIMARY KEY(account_id,theme)
);
CREATE TABLE economy_daily_free (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 day date NOT NULL, PRIMARY KEY(account_id,day)
);
CREATE TABLE economy_receipts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id text NOT NULL CHECK(length(request_id) BETWEEN 8 AND 80),
 intent jsonb NOT NULL, result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(account_id,request_id)
);
CREATE TABLE economy_spins (
 id bigserial PRIMARY KEY, account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id text NOT NULL, theme text NOT NULL, item_id text NOT NULL,
 roll integer NOT NULL CHECK(roll BETWEEN 0 AND 9999), guaranteed boolean NOT NULL,
 duplicate boolean NOT NULL, refund integer NOT NULL CHECK(refund>=0),
 free boolean NOT NULL, misses_after smallint NOT NULL CHECK(misses_after BETWEEN 0 AND 49),
 catalog_version integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(account_id,request_id)
);
CREATE INDEX economy_spins_history ON economy_spins(account_id,id DESC);
CREATE TABLE economy_titles (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 title_id text NOT NULL, granted_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(account_id,title_id)
);
