import test from 'node:test';
import assert from 'node:assert/strict';
import {createProductionGroupAdapters} from '../../../server/src/game/talent/group/production.js';
import {createGroupTalentAdapter} from '../../../server/src/game/talent/group/talents.js';
import {TALENT_TABLES} from '../../../server/src/game/talent/store.js';

test('account talent erase includes GROUP reservations after GROUP releases its roster',()=>{
  assert.ok(TALENT_TABLES.includes('talent_group_inventory_reservations'));
});

test('inventory reserve is idempotent and rejects changed retry payloads', async () => {
  const rows = new Map(), id='00000000-0000-4000-8000-000000000001';
  const q = {
    async one(sql, args) {
      if (sql.startsWith('INSERT INTO game.talent_group_inventory_reservations')) { rows.set(args[1], {reservation_id:args[1], items:args[2], state:'reserved'}); return {reservation_id:args[1]}; }
      if (sql.includes('talent_group_inventory_reservations')) return rows.get(args[1]) || null;
      if (sql.includes('player_quan')) return {ingredients: 10};
      return null;
    },
    async query(sql, args) {
      if (sql.includes('FROM accounts')) return {rows:[{id}]};
      return {rows:[],rowCount:1};
    }
  };
  const {inventory}=createProductionGroupAdapters();
  const items=[{itemId:'ingredient_1',qty:1}];
  assert.deepEqual(await inventory.reserve(q,id,'k',items),{reservationId:'group:k'});
  assert.deepEqual(await inventory.reserve(q,id,'k',items),{reservationId:'group:k'});
  await assert.rejects(() => inventory.reserve(q,id,'k',[{itemId:'ingredient_2',qty:1}]), /reservation_mismatch/);
});

test('inventory release expires a full bag and keeps overflow for a later claim', async () => {
  const id='00000000-0000-4000-8000-000000000001',rid='group:full-bag',updates=[];
  const q={
    async one(sql,args){
      if(sql.includes('FROM accounts'))return {id};
      if(sql.includes('talent_group_inventory_reservations'))return {items:JSON.stringify([{itemId:'ingredient_1',qty:4}]),state:'reserved',pending_items:[]};
      if(sql.includes('SELECT ingredients FROM player_quan'))return {ingredients:80};
      return null;
    },
    async query(sql,args){
      if(sql.includes('FROM accounts'))return {rows:[{id}]};
      if(sql.includes('talent_group_inventory_reservations SET')){updates.push(args);return {rowCount:1};}
      return {rows:[],rowCount:1};
    }
  };
  const {inventory}=createProductionGroupAdapters();
  assert.deepEqual(await inventory.release(q,id,rid),{reservationId:rid,released:true});
  assert.equal(updates.at(-1)[1],rid);
  assert.deepEqual(JSON.parse(updates.at(-1)[2]),[{itemId:'ingredient_1',qty:4}]);
});

test('production completion uses trusted activity intervals and drops a five-minute AFK gap', async () => {
  const id = '00000000-0000-4000-8000-000000000001';
  const sessions = { activityIntervals: async (accountId, fromMs, toMs) => {
    assert.equal(accountId, id); assert.equal(fromMs, 0); assert.equal(toMs, 660000);
    return [{fromMs:0,toMs:120000},{fromMs:420000,toMs:660000}];
  }};
  const {authority, intervals} = createProductionGroupAdapters({sessions, now: () => 660000});
  const instance = {id:'00000000-0000-4000-8000-000000000002', startedAt:0,
    members:[{accountId:id, joinedAt:0, leftAt:null}]};
  const facts = await authority.completion({}, instance);
  assert.equal(facts.length, 1); assert.equal(facts[0].activeSeconds, 360);
  assert.deepEqual(await intervals({}, {accountId:id,fromMs:0,toMs:660000}), [{fromMs:0,toMs:120000},{fromMs:420000,toMs:660000}]);
});

test('group XP adapter emits deterministic base and bonus sources once per verified segment', async () => {
  const q = {}, calls = [], id = '00000000-0000-4000-8000-000000000001';
  const adapter = createGroupTalentAdapter({
    intervals: async () => [{fromMs:0,toMs:120000},{fromMs:420000,toMs:660000}],
    observe: async (_q, fact) => { calls.push(fact); return {xpDelta: fact.kind === 'group_bonus' ? 3 : 10}; },
  });
  const result = await adapter.observeGroup(q, {accountId:id, instanceId:'00000000-0000-4000-8000-000000000002',
    sourceId:'completion:instance:account', category:'group', kind:'mission', fromMs:0,toMs:660000,activeSeconds:360,bonusPct:100,
    evidence:{service:'talent_group',entityId:'00000000-0000-4000-8000-000000000002'}});
  assert.equal(result.xpDelta, 26); assert.equal(calls.length, 4);
  assert.deepEqual(calls.map(f => [f.kind, f.activeSeconds]), [['mission',120],['group_bonus',120],['mission',240],['group_bonus',240]]);
  assert.equal(new Set(calls.map(f => f.sourceId)).size, 4);
});

test('missing production activity authority fails closed instead of paying elapsed time', async () => {
  const {authority} = createProductionGroupAdapters({now: () => 1000});
  await assert.rejects(() => authority.completion({}, {id:'00000000-0000-4000-8000-000000000002',startedAt:0,members:[{accountId:'00000000-0000-4000-8000-000000000001',joinedAt:0}]}), /service_unavailable/);
});

test('native scoped segments reach CORE unchanged rather than broad session intervals',async()=>{
 const calls=[],segments=[{fromMs:1000,toMs:2000},{fromMs:9000,toMs:11000}];
 const adapter=createGroupTalentAdapter({intervals:async()=>{throw Error('must preserve mission scope');},observe:async(_q,fact)=>{calls.push(fact);return {xpDelta:1};}});
 const fact={accountId:'00000000-0000-4000-8000-000000000001',instanceId:'00000000-0000-4000-8000-000000000002',sourceId:'completion:instance:account',category:'group',kind:'mission',fromMs:1000,toMs:11000,activeSeconds:3,segments,bonusPct:100,evidence:{service:'talent_group',entityId:'00000000-0000-4000-8000-000000000002'}};
 await adapter.observeGroup({},fact);
 assert.deepEqual(calls.map(f=>[f.fromMs,f.toMs]),[[1000,2000],[1000,2000],[9000,11000],[9000,11000]]);
 assert.ok(calls.every(f=>!Object.hasOwn(f,'segments')),'CORE schema excludes the private segment list');
 await assert.rejects(()=>adapter.observeGroup({}, {...fact,segments:[{fromMs:1000,toMs:2000}]}),/service_unavailable/);
});
