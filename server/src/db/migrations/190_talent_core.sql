CREATE TABLE game.talent_accounts (
 account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 xp integer NOT NULL DEFAULT 0 CHECK(xp BETWEEN 0 AND 5800),level integer NOT NULL DEFAULT 0 CHECK(level BETWEEN 0 AND 20),
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),primary_role text,show_icon boolean NOT NULL DEFAULT true,
 catalog_version text NOT NULL DEFAULT 'talent-1',CHECK(xp>=100*level+10*level*(level-1)),CHECK(level=20 OR xp<100*(level+1)+10*(level+1)*level)
);
CREATE TABLE game.talent_nodes(account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,node_id text NOT NULL,learned_at bigint NOT NULL,PRIMARY KEY(account_id,node_id));
CREATE TABLE game.talent_unlocks(account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,milestone_id text NOT NULL,source_id text NOT NULL,unlocked_at bigint NOT NULL,PRIMARY KEY(account_id,milestone_id));
CREATE TABLE game.talent_daily(account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,vn_day date NOT NULL,eligible_seconds double precision NOT NULL DEFAULT 0 CHECK(eligible_seconds>=0),xp integer NOT NULL DEFAULT 0 CHECK(xp BETWEEN 0 AND 720),category_counts jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(category_counts)='object'),PRIMARY KEY(account_id,vn_day));
CREATE TABLE game.talent_activity_intervals(account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,source_id text NOT NULL CHECK(length(source_id)<=160),vn_day date,segments jsonb NOT NULL,base_xp double precision NOT NULL DEFAULT 0,group_bonus_xp double precision NOT NULL DEFAULT 0,category text NOT NULL,completed_at bigint NOT NULL,PRIMARY KEY(account_id,source_id));
CREATE INDEX talent_intervals_day ON game.talent_activity_intervals(account_id,vn_day);
CREATE TABLE game.talent_receipts(account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,req_id uuid NOT NULL,intent_hash text NOT NULL,payload_hash text NOT NULL,catalog_version text NOT NULL,response jsonb NOT NULL,created_at bigint NOT NULL,PRIMARY KEY(account_id,req_id));
CREATE TABLE game.talent_outbox(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,source_id text NOT NULL,fact jsonb NOT NULL,status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','done')),attempts integer NOT NULL DEFAULT 0,next_at bigint NOT NULL DEFAULT 0,UNIQUE(account_id,source_id));
CREATE INDEX talent_outbox_pending ON game.talent_outbox(next_at) WHERE status='pending';
