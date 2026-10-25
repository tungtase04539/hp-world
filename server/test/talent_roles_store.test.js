import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {createRoleStore} from '../src/game/talent/roles/store.js';
// testOnly: schema192 contract fixture; not a migration or production DB.
const schema=`CREATE SCHEMA game;
CREATE TABLE game.talent_instances(id uuid PRIMARY KEY,kind text,definition_id text,owner_id uuid,state text,revision bigint,config jsonb,roster_snapshot jsonb,catalog_version text,lease_until bigint,ended_at bigint);
CREATE TABLE game.talent_members(instance_id uuid REFERENCES game.talent_instances ON DELETE CASCADE,account_id uuid,role_id text,consented_at bigint,joined_at bigint,left_at bigint,PRIMARY KEY(instance_id,account_id));
CREATE UNIQUE INDEX active_member ON game.talent_members(account_id) WHERE left_at IS NULL;
CREATE TABLE game.talent_instance_steps(instance_id uuid,step_id text,account_id uuid,source_id text,result jsonb,PRIMARY KEY(instance_id,step_id,account_id),UNIQUE(instance_id,source_id));`;
test('ROLES durable state, unique active membership, atomic rollback and terminal release',async()=>{
  const db=new PGlite();await db.exec(schema);const store=createRoleStore();
  const owner='00000000-0000-4000-8000-000000000001';
  const s={id:'00000000-0000-4000-8000-000000000002',roleId:'craft',ownerId:owner,state:'draft',revision:0,leaseUntil:15000,members:[{accountId:owner,consentedAt:0}],steps:[]};
  try {
    await db.transaction(q=>store.insert(q,s));
    await assert.rejects(db.transaction(q=>store.insert(q,{...s,id:'00000000-0000-4000-8000-000000000003'})));
    assert.equal((await db.query('SELECT count(*) FROM game.talent_instances')).rows[0].count,1);
    await assert.rejects(db.transaction(async q=>{
      const loaded=await store.lock(q,s.id);loaded.state='active';loaded.revision++;
      await store.save(q,loaded);throw Error('lost after inventory write, before receipt');
    }));
    assert.equal((await db.transaction(q=>store.lock(q,s.id))).state,'draft');
    await db.transaction(async q=>{const loaded=await store.lock(q,s.id);loaded.state='completed';loaded.endedAt=100;const guest='00000000-0000-4000-8000-000000000005';loaded.members.push({accountId:guest,consentedAt:0});loaded.steps=[{id:'role.craft.step.1',accountId:owner,evidence:{verified:true}},{id:'role.craft.step.1',accountId:guest,evidence:{verified:true}}];await store.save(q,loaded);await store.save(q,loaded);});
    assert.equal((await db.query('SELECT count(*) FROM game.talent_instance_steps')).rows[0].count,2);
    assert.equal(await store.activeFor(db,owner),null);
    await db.transaction(q=>store.insert(q,{...s,id:'00000000-0000-4000-8000-000000000004'}));
  } finally {await db.close();}
});
