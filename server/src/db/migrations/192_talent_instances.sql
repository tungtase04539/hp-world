CREATE TABLE game.talent_instances(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),kind text NOT NULL CHECK(kind IN ('role','group')),definition_id text NOT NULL,owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,state text NOT NULL CHECK(state IN ('draft','forming','active','settling','completed','cancelled','expired')),revision bigint NOT NULL DEFAULT 0,config jsonb NOT NULL DEFAULT '{}',roster_snapshot jsonb,catalog_version text NOT NULL DEFAULT 'talent-1',lease_until bigint,ended_at bigint);
CREATE TABLE game.talent_members(instance_id uuid REFERENCES game.talent_instances(id) ON DELETE CASCADE,account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,role_id text NOT NULL,consented_at bigint NOT NULL,joined_at bigint NOT NULL,left_at bigint,PRIMARY KEY(instance_id,account_id));
CREATE UNIQUE INDEX talent_member_active ON game.talent_members(account_id) WHERE left_at IS NULL;
CREATE TABLE game.talent_instance_steps(instance_id uuid NOT NULL,step_id text NOT NULL,account_id uuid NOT NULL,source_id text NOT NULL,result jsonb NOT NULL,PRIMARY KEY(instance_id,step_id,account_id),UNIQUE(instance_id,source_id),FOREIGN KEY(instance_id,account_id) REFERENCES game.talent_members(instance_id,account_id) ON DELETE CASCADE);
-- Shared jobs/role lease; source completion and D1 payment stay in the source transaction.
CREATE TABLE game.talent_work_slots(account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,slot_id uuid NOT NULL DEFAULT gen_random_uuid(),instance_id text NOT NULL,from_ms bigint NOT NULL,to_ms bigint NOT NULL,settled_source text,CHECK(to_ms>=from_ms));

-- Auth may delete directly, bypassing the JS erasure hook. Scrub entire instance
-- snapshots containing this member before FK cascades remove the lookup rows.
CREATE FUNCTION game.talent_forget_account() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,game,pg_temp AS $talent_forget$
 BEGIN
  DELETE FROM game.talent_instances WHERE owner_id=OLD.id OR id IN
   (SELECT instance_id FROM game.talent_members WHERE account_id=OLD.id);
  RETURN OLD;
 END $talent_forget$;
CREATE TRIGGER talent_account_erasure BEFORE DELETE ON accounts
 FOR EACH ROW EXECUTE FUNCTION game.talent_forget_account();
