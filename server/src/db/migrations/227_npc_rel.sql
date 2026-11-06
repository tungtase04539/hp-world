-- G12c: relationship counters and immutable request/completion receipts only.
CREATE TABLE v2_npc_rel (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 npc_id text NOT NULL CHECK (npc_id ~ '^npc\.n[0-9]{2}_[a-z0-9_]+$'),
 points integer NOT NULL DEFAULT 0 CHECK (points >= 0),
 talk_game_day bigint NULL,
 buy_game_day bigint NULL,
 buy_count integer NOT NULL DEFAULT 0 CHECK (buy_count BETWEEN 0 AND 3),
 gift_vn_day date NULL,
 -- g12 retains ALL talk/purchase/gift day keys and completion identities.
 flags jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(flags)='object'),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,npc_id)
);
CREATE TABLE v2_npc_rel_receipts (
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id uuid NOT NULL,
 fingerprint char(64) NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
 completion_key text NULL CHECK (length(completion_key) BETWEEN 1 AND 240),
 result jsonb NOT NULL CHECK (jsonb_typeof(result)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,request_id),
 UNIQUE(account_id,completion_key)
);
ALTER TABLE v2_npc_rel ENABLE ROW LEVEL SECURITY;
ALTER TABLE v2_npc_rel_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON v2_npc_rel,v2_npc_rel_receipts FROM PUBLIC;
-- Existing migration runner supplies FORCE RLS/server_only in game schema.
