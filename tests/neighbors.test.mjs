import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NEIGHBORS,NEIGHBOR_MEMORIES,neighborAction as act,neighborState,neighborDay} from '../js/shared/neighbors.js';
import {createSoloLife} from '../js/life_solo.js';
import {LIFE_POINTS,DRINKS} from '../js/shared/life.js';
test('every reachable neighbour has paired story text and valid existing gift prices',()=>{
 for(const [id,n]of Object.entries(NEIGHBORS)){
  assert.equal(LIFE_POINTS.find(p=>p.id===id)?.kind,'cafe');assert.equal(n.scenes.length,3);
  assert.ok(DRINKS.find(d=>d.id===n.likes)?.price>0);
  for(const pair of [n.clue,...n.scenes,...n.choices.map(c=>c.slice(1))]){
   assert.equal(pair.length,2);for(const text of pair){assert.ok(text.trim());assert.ok(!text.includes('\ufffd'));}
  }
  for(const [choice]of n.choices)assert.equal(NEIGHBOR_MEMORIES[choice].length,2);
 }
});
test('Vietnam day, daily bounds, wrong gifts, scene gates and remembered choices',()=>{
 const p={},id='opera-tea',t=Date.parse('2026-10-25T16:59:59Z');
 assert.equal(neighborDay(t+1000),neighborDay(t)+1);
 assert.throws(()=>act(p,id,'neighborGift','tea',t),/talk_first/);
 act(p,id,'neighborTalk',null,t);assert.throws(()=>act(p,id,'neighborTalk',null,t),/today/);
 act(p,id,'neighborGift','milk',t);assert.equal(neighborState(p,id).xp,1);
 assert.throws(()=>act(p,id,'neighborChoice','bells',t),/locked/);
 assert.throws(()=>act(p,id,'neighborGift','tea',t),/today/);
 for(let day=1;day<=3;day++){
  const at=t+day*86400000;act(p,id,'neighborTalk',null,at);act(p,id,'neighborGift','tea',at);
  assert.throws(()=>act(p,id,'neighborChoice','invalid',at),/bad_choice/);
  act(p,id,'neighborChoice',day%2?'bells':'chairs',at);
 }
 assert.equal(p.neighbors[id].scene,3);assert.equal(p.neighbors[id].xp,6);
 assert.deepEqual(p.neighbors[id].choices,['bells','chairs','bells']);
 act(p,id,'neighborTalk',null,t+90*86400000);assert.equal(p.neighbors[id].xp,6);
 assert.equal(neighborState(p,'tambac-tea').xp,0);
});
test('solo reload, paid gift retry and insufficient funds are atomic',async()=>{
 let raw=null,t=Date.now();const storage={getItem:()=>raw,setItem:(k,v)=>raw=v},point=LIFE_POINTS.find(p=>p.id==='opera-tea');
 const create=()=>createSoloLife({storage,now:()=>t,hour:()=>12,position:()=>point});let life=create();
 const call=(action,item,requestId=crypto.randomUUID())=>life.command({action,item,requestId},point);
 await call('join');await call('neighborTalk');const key=crypto.randomUUID();
 const first=await call('neighborGift','tea',key);assert.equal(first.balance,97000);
 life=create();assert.deepEqual(await call('neighborGift','tea',key),JSON.parse(JSON.stringify(first)));
 assert.equal((await call('neighborGift','milk',key)).error,'idempotency_conflict');
 assert.equal((await call('neighborGift','tea')).error,'neighbor_gift_today');
 const saved=JSON.parse(raw);saved.balance=0;raw=JSON.stringify(saved);t+=86400000;life=create();await call('neighborTalk');
 assert.equal((await call('neighborGift','tea')).error,'insufficient_funds');
 assert.notEqual(JSON.parse(raw).progress.neighbors[point.id].giftDay,neighborDay(t));
});
