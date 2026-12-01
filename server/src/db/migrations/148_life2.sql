-- LD-LIFE2, runner sets search_path to game. Server owns every mutation.
CREATE TABLE life2_items (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 item_id text NOT NULL, quantity integer NOT NULL CHECK(quantity BETWEEN 0 AND 1000),
 PRIMARY KEY(account_id,item_id)
);
CREATE TABLE life2_casts (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 spot_id text NOT NULL, cast_at timestamptz NOT NULL, bite_at timestamptz NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE TABLE life2_stamps (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 stamp_id text NOT NULL, earned_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,stamp_id)
);
CREATE TABLE life2_receipts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id text NOT NULL CHECK(length(request_id) BETWEEN 8 AND 80),
 intent jsonb NOT NULL, result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,request_id)
);
CREATE TABLE life2_kites (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 kite_id text NOT NULL, x real NOT NULL, z real NOT NULL, line real NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX life2_kites_alive ON life2_kites(expires_at);
ALTER TABLE life2_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE life2_casts ENABLE ROW LEVEL SECURITY;
ALTER TABLE life2_stamps ENABLE ROW LEVEL SECURITY;
ALTER TABLE life2_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE life2_kites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON life2_items,life2_casts,life2_stamps,life2_receipts,life2_kites FROM PUBLIC;
