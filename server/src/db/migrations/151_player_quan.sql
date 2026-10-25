-- Player stalls: all tables live in runner search_path=game; security.js forces server-only RLS.
CREATE TABLE player_quan (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 name text NOT NULL CHECK(length(name) BETWEEN 3 AND 32), zone text NOT NULL,
 x double precision NOT NULL, z double precision NOT NULL,
 open boolean NOT NULL DEFAULT true, dish_id text NOT NULL,
 stock integer NOT NULL DEFAULT 0 CHECK(stock BETWEEN 0 AND 40),
 ingredients integer NOT NULL DEFAULT 0 CHECK(ingredients BETWEEN 0 AND 80),
 last_npc_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX player_quan_open_zone ON player_quan(zone) WHERE open;
CREATE TABLE player_quan_daily (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 day date NOT NULL, earned integer NOT NULL DEFAULT 0 CHECK(earned BETWEEN 0 AND 30000),
 PRIMARY KEY(account_id,day)
);
CREATE TABLE player_quan_food (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 dish_id text NOT NULL, quantity integer NOT NULL DEFAULT 0 CHECK(quantity BETWEEN 0 AND 40),
 PRIMARY KEY(account_id,dish_id)
);
CREATE TABLE player_quan_receipts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id text NOT NULL CHECK(length(request_id) BETWEEN 8 AND 80),
 intent jsonb NOT NULL, result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,request_id)
);
