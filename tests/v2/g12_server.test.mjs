import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createDb} from '../../server/src/db/db.js';
import {migrate,MIGRATIONS_DIR} from '../../server/src/db/migrate.js';
import {createNpcRel} from '../../server/src/game/npc_rel.js';
import {register as registerApi} from '../../server/src/api/npc.js';
import {createNpcSolo} from '../../js/v2/solo/npc.js';
import {createMemorySoloStore,seededRandom} from './harness.mjs';
import {content} from './fixtures/g12_content.mjs';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS,gameTime,gameHourFloat} from '../../js/shared/v2/clock.js';
import {npcStateAt} from '../../js/shared/v2/npc_schedule.js';
const c=content(),npcId=c.records[0].id,atHour=h=>V2_CLOCK_EPOCH_MS+h*GAME_DAY_S*1000/24;
const open=()=>c.anchors.points[c.anchors.npcs[npcId].blocks[2].dry];
for(const schema of ['public','game'])test(`G12 migration 227 ${schema}: pre-227 upgrade after 231, twice, isolation, FK, nonnegative and RLS`,async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
 if(schema==='game'){await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp');db.schema='game';}
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'g12-pre227-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 for(const f of fs.readdirSync(MIGRATIONS_DIR))if(f.endsWith('.sql')&&!f.startsWith('227_'))fs.copyFileSync(path.join(MIGRATIONS_DIR,f),path.join(dir,f));
 const pre=await migrate(db,{dir});assert.ok(pre.current>=231);
 const before=(await db.query('SELECT tablename FROM pg_tables WHERE schemaname=$1 ORDER BY tablename',[schema])).rows.map(r=>r.tablename);
 const result=await migrate(db);assert.deepEqual(result.applied,['227_npc_rel.sql']);assert.deepEqual((await migrate(db)).applied,[]);
 const names=(await db.query('SELECT tablename FROM pg_tables WHERE schemaname=$1 ORDER BY tablename',[schema])).rows.map(r=>r.tablename);
 assert.deepEqual(names.filter(n=>!before.includes(n)),['v2_npc_rel','v2_npc_rel_receipts']);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await db.query('INSERT INTO v2_npc_rel(account_id,npc_id) VALUES($1,$2)',[id,npcId]);
 await db.query("INSERT INTO v2_npc_rel_receipts(account_id,request_id,fingerprint,result) VALUES($1,$2,$3,'{}')",[id,randomUUID(),'a'.repeat(64)]);
 await assert.rejects(db.query('UPDATE v2_npc_rel SET points=-1 WHERE account_id=$1',[id]),/check constraint/);
 await assert.rejects(db.query('UPDATE v2_npc_rel SET buy_count=4 WHERE account_id=$1',[id]),/check constraint/);
 for(const name of ['v2_npc_rel','v2_npc_rel_receipts']){
  const security=await db.one('SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid=$1::regclass',[name]);assert.equal(security.relrowsecurity,true);assert.equal(security.relforcerowsecurity,schema==='game');
  if(schema==='game')assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_policies WHERE schemaname='game' AND tablename=$1 AND policyname='server_only'",[name])).n,1);
 }
 await db.query('DELETE FROM accounts WHERE id=$1',[id]);
 for(const n of ['v2_npc_rel','v2_npc_rel_receipts'])assert.equal((await db.one('SELECT count(*)::int AS n FROM '+n)).n,0);
 assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname=$1 AND tablename IN ('v2_npc_rel','v2_npc_rel_receipts')",[schema==='game'?'public':'game'])).n,0);
});
test('G12 fresh DB authority, latency, gifts, durable concurrent receipts, post-commit bus and online/solo parity',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 let at=atHour(10),p={...open()},rain=false,active=true;
 const emitted=[],bus={emit:(kind,data)=>emitted.push({kind,data})};
 const facts=new Map(),completions={resolve:async(q,id,i)=>{assert.notEqual(q,db);assert.equal(typeof id,'string');return facts.get(i.source+':'+i.completionId);}};
 const make=()=>createNpcRel({...c,db,now:()=>at,weather:()=>rain,bus,authority:async()=>active?{sessionId:'session',canPlay:true,age:'18+',position:p}:null,completions});
 let online=make(),other=make();
 p={x:open().x+3.9,z:open().z};const first=await online.talk(account,{npcId,requestId:randomUUID()});assert.equal(first.gained,2);
 p={x:open().x+4.1,z:open().z};assert.equal((await online.talk(account,{npcId,requestId:randomUUID()})).code,'NPC_TOO_FAR');
 p={...open()};const requestId=randomUUID(),intent={npcId,requestId};
 const both=await Promise.all([online.talk(account,intent),other.talk(account,intent)]);assert.deepEqual(both[0],both[1]);assert.equal(both[0].gained,0);
 assert.equal((await other.talk(account,{...intent,npcId:c.records[1].id})).code,'INTENT_CONFLICT');
 assert.equal((await online.talk(account,{...intent,time:0,points:999,position:p})).code,'BAD_REQUEST');
 active=false;assert.equal((await online.talk(account,{npcId,requestId:randomUUID()})).code,'NO_SESSION');active=true;
 at=atHour(2);p=online.npcState(npcId,at);assert.equal((await online.talk(account,{npcId,requestId:randomUUID()})).code,'NPC_ASLEEP');
 at=atHour(6.5);p=online.npcState(npcId,at-2000);assert.equal((await online.talk(account,{npcId,requestId:randomUUID()})).ok,true);
 const random=seededRandom(912);for(let i=0;i<500;i++){const ms=V2_CLOCK_EPOCH_MS+random()*3*GAME_DAY_S*1000;for(const r of c.records)for(const raining of [false,true]){assert.deepEqual(online.npcState(r.id,ms,raining),npcStateAt(r,c.anchors,c.paths,{...gameTime(ms),hourFloat:gameHourFloat(ms)},{raining}));}}
 at=atHour(10);const dry=online.npcState(npcId,at,false),wet=online.npcState(npcId,at,true),len=Math.hypot(wet.x-dry.x,wet.z-dry.z);
 assert.ok(len>.5);p={x:wet.x+(wet.x-dry.x)/len*3.9,z:wet.z+(wet.z-dry.z)/len*3.9};rain=false;
 assert.equal((await online.talk(account,{npcId,requestId:randomUUID()})).code,'NPC_TOO_FAR');
 rain=true;assert.equal((await online.talk(account,{npcId,requestId:randomUUID()})).ok,true);rain=false;
 const before=await online.state(account);assert.equal((await online.gift(account,{npcId,itemId:'owned-item',requestId:randomUUID()})).code,'GIFT_UNAVAILABLE');assert.deepEqual((await online.state(account)).state,before.state);
 assert.equal((await online.gift(account,{npcId,itemId:'x',giftTag:'liked',requestId:randomUUID()})).code,'BAD_REQUEST');
 const pending={source:'future',completionId:'none',requestId:randomUUID()};
 assert.equal((await online.trustedCompletion(account,pending)).code,'COMPLETION_UNAVAILABLE');
 facts.set('future:none',{kind:'buy',npcId});
 assert.equal((await online.trustedCompletion(account,pending)).code,'COMPLETION_UNAVAILABLE');
 assert.equal((await online.trustedCompletion(account,{...pending,requestId:randomUUID()})).gained,1);
 facts.set('g15:help1',{kind:'event',npcId});
 const completion={source:'g15',completionId:'help1',requestId:randomUUID()};
 const helps=await Promise.all([online.trustedCompletion(account,completion),other.trustedCompletion(account,{...completion,requestId:randomUUID()})]);assert.equal(helps[0].gained,8);assert.deepEqual(helps[1],helps[0]);
 at+=3*86400000;online.stop();online=make();assert.deepEqual(await online.trustedCompletion(account,completion),helps[0]);assert.deepEqual(await online.talk(account,intent),both[0]);
 assert.equal(emitted.length,3);assert.equal(emitted[0].kind,'v2.relationship.gain');assert.deepEqual(Object.keys(emitted[0].data).sort(),['accountId','gained','level','npcId','points']);
 // Fresh second account, identical script and receipts in the established SoloStore.
 const second=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,store=createMemorySoloStore();
 const syncFacts={resolve:(_tx,_id,i)=>facts.get(i.source+':'+i.completionId)};
 const solo=createNpcSolo({...c,store,now:()=>at,weather:()=>rain,position:()=>p,completions:syncFacts});
 at=atHour(10);p={...open()};
 const script=[['talk',{npcId,requestId:randomUUID()}],...Array.from({length:4},(_,i)=>{facts.set('g8:b'+i,{kind:'buy',npcId});return ['trustedCompletion',{source:'g8',completionId:'b'+i,requestId:randomUUID()}];}),['trustedCompletion',{source:'g15',completionId:'help1',requestId:randomUUID()}]];
 for(const [method,i]of script){assert.deepEqual(await online[method](second,i),solo[method](i));assert.deepEqual((await online.state(second)).state,solo.state().state);}
 at+=3*86400000;for(const [method,i]of script)assert.deepEqual(await online[method](second,i),solo[method](i));
 online.stop();other.stop();
});
test('G12 direct API is self-gating, authenticated, rate limited, strict and lazy',async()=>{
 const routes=new Map(),stops=[],services=new Map(),account=randomUUID();let gets=0;
 const app={db:{one:async()=>({status:'active'})},config:{v2:{enabled:true}},nowMs:()=>atHour(10),get:n=>{gets++;if(n==='auth')return {verifyAccess:async token=>token==='ok'?{sub:account}:null};return services.get(n);},provide:(n,s)=>services.set(n,s),onStop:f=>stops.push(f),http:{get:(p,h)=>routes.set(p,h),post:(p,h)=>routes.set(p,h)}};
 registerApi(app,{content:c});assert.equal(gets,0);assert.equal(routes.size,3);
 const handler=routes.get('/v1/npc');await assert.rejects(handler({headers:{}}),e=>e.status===401);
 const off=new Proxy({config:{v2:{enabled:false}}},{get(t,k){if(k==='config')return t[k];throw Error('off_app_work:'+String(k));}});registerApi(off);registerApi(off,{enabled:false});
 for(let i=0;i<12;i++)await handler({headers:{authorization:'Bearer ok'}}).catch(e=>assert.equal(e.status,503));
 await assert.rejects(handler({headers:{authorization:'Bearer ok'}}),e=>e.status===429);
 for(const stop of stops.reverse()){stop();stop();}
});
test('G12 rolled-back state and receipts never publish a gain; commit publishes only after tx resolves',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 let rollback=true,inTx=false;const emitted=[];
 const adapter={query:(...a)=>db.query(...a),tx:async fn=>{inTx=true;try{return await db.tx(async q=>{const value=await fn(q);if(rollback)throw Error('forced_rollback');return value;});}finally{inTx=false;}}};
 const service=createNpcRel({...c,db:adapter,now:()=>atHour(10),authority:()=>({sessionId:'s',canPlay:true,age:'18+',position:open()}),bus:{emit(kind,data){assert.equal(inTx,false);emitted.push({kind,data});}}});
 const intent={npcId,requestId:randomUUID()};await assert.rejects(service.talk(account,intent),/forced_rollback/);
 for(const table of ['v2_npc_rel','v2_npc_rel_receipts'])assert.equal((await db.one('SELECT count(*)::int AS n FROM '+table)).n,0);
 assert.equal(emitted.length,0);rollback=false;assert.equal((await service.talk(account,intent)).gained,2);assert.equal(emitted.length,1);
 assert.equal((await service.talk(account,intent)).gained,2);assert.equal(emitted.length,1);service.stop();
});
