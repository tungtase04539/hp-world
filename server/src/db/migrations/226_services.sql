-- G11: one account budget shared by shops, fleet and service credits.
-- Names follow the runner's search_path in public and game; no existing data changes.
CREATE TABLE v2_passive_day (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  vn_day date NOT NULL,
  earned integer NOT NULL DEFAULT 0 CHECK (earned >= 0),
  PRIMARY KEY (account_id, vn_day)
);
CREATE TABLE v2_till (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  bucket text NOT NULL CHECK (bucket IN ('shop','fleet')),
  amount integer NOT NULL DEFAULT 0 CHECK (amount >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, bucket)
);
CREATE TABLE v2_passive_credit (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9_.:-]{1,160}$'),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  vn_day date NOT NULL,
  bucket text NOT NULL CHECK (bucket IN ('shop','fleet')),
  source text NOT NULL CHECK (source ~ '^[a-z0-9_.]{1,64}$'),
  requested integer NOT NULL CHECK (requested >= 0),
  applied integer NOT NULL CHECK (applied >= 0 AND applied <= requested),
  accrual jsonb NULL CHECK (accrual IS NULL OR jsonb_typeof(accrual) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE v2_service_order (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('eat','ride','repair','photo','tour','fleet_rental')),
  job_id text NULL CHECK (job_id ~ '^[a-z][a-z0-9_]*$'),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','done','cancelled','expired')),
  quoted_price integer NOT NULL CHECK (quoted_price >= 0),
  price_factor numeric(4,3) NOT NULL CHECK (price_factor BETWEEN 0.8 AND 1.2),
  target jsonb NOT NULL CHECK (jsonb_typeof(target) = 'object' AND octet_length(target::text) <= 512),
  quote_details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(quote_details) = 'object' AND octet_length(quote_details::text) <= 4096),
  start_request text NOT NULL CHECK (start_request ~ '^[a-z0-9_-]{8,64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  completed_at timestamptz NULL,
  CHECK (buyer_id <> seller_id),
  UNIQUE (buyer_id, start_request)
);
CREATE UNIQUE INDEX v2_service_buyer_open ON v2_service_order(buyer_id) WHERE status='open';
CREATE INDEX v2_service_seller_open ON v2_service_order(seller_id) WHERE status='open';
CREATE TABLE v2_service_log (
  order_id uuid PRIMARY KEY REFERENCES v2_service_order(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('eat','ride','repair','photo','tour','fleet_rental')),
  vn_day date NOT NULL,
  counted boolean NOT NULL,
  buyer_paid integer NOT NULL CHECK (buyer_paid >= 0),
  seller_got integer NOT NULL CHECK (seller_got >= 0),
  into_till integer NOT NULL CHECK (into_till >= 0 AND into_till <= seller_got),
  seconds integer NOT NULL CHECK (seconds >= 0),
  lease_from timestamptz NULL,
  lease_until timestamptz NULL,
  receipt jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((lease_from IS NULL AND lease_until IS NULL) OR (lease_from IS NOT NULL AND lease_until IS NOT NULL AND lease_until > lease_from))
);
CREATE INDEX v2_service_pair_day ON v2_service_log(buyer_id,seller_id,kind,vn_day);
CREATE INDEX v2_service_buyer_lease ON v2_service_log(buyer_id,lease_until);
ALTER TABLE v2_passive_day ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_till ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_passive_credit ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_service_order ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_service_log ENABLE ROW LEVEL SECURITY;
-- protectGameSchema forces RLS and installs server_only policies in game mode.
