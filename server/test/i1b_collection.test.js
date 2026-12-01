import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices} from '../src/app.js';
import {createSo} from '../src/game/so.js';
import {createServiceJobs4} from '../src/game/jobs4/service.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createI1Collection,readI1So} from '../src/game/v2/integration/collection.js';
import {createI1FoodPorts} from '../src/game/v2/integration/providers.js';
import {servicePlugins} from '../../js/shared/v2/jobs/service/index.js';
import {serviceContext,serviceLog,atHour,tables} from '../../tests/v2/g6f_contract.test.mjs';
import {solution} from '../../tests/v2/g4f_fixtures.test.mjs';
import {randomUUID} from 'node:crypto';
import {register as registerTalents} from '../src/api/talents.js';
import {register as registerCups} from '../src/api/cups.js';
import {cupWeek} from '../../js/shared/v2/cups/rules.js';
import {WEEKLY_CUPS} from '../../js/shared/v2/rep.js';
import {realMsUntilGameHour} from '../../js/shared/v2/clock.js';

async function setup(t,start=atHour(10)){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);t.after(()=>db.close());let at=start;
 const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
 const pushes=[],so=createSo({db,now:()=>at,bus:{emit:(kind,value)=>pushes.push({kind,value})}});
 const app={...createServices(),db,nowMs:()=>at,config:{v2:{enabled:true}},bus:{on:()=>()=>{},emit(){}},
  http:{get(){},post(){}},timers:{every:()=>()=>{}},onStop:fn=>t.after(fn)};app.provide('so',so);
 return {db,id,so,app,pushes,now:()=>at,advance:ms=>at+=ms};
}
test('I1b G4 real lesson stamps commit through G16; eight replays, rollback and post-commit push only',async t=>{
 const f=await setup(t);let qSeen,throwProof=false;
 const proof=async(tx,id,{foodId})=>{qSeen=tx.q;assert.notEqual(qSeen,f.db);if(throwProof)throw Error('rollback');const dish=food.catalog.byFood[foodId];return {npcId:dish.seller??dish.teacher,atMs:f.now(),verified:true};};
 const food=createI1FoodPorts(f.app,{proofs:{find:proof,taste:proof,teacherNear:()=>true}}),dish=food.catalog.foods.find(d=>d.jobId==='phu_bep');
 for(const stage of ['find','taste']){
  const body={requestId:'i1:'+stage,foodId:dish.id,stage,evidenceId:'trusted:'+stage};
  const rs=await Promise.all(Array.from({length:8},()=>food.authority.confirm(f.id,body)));assert.ok(rs.every(r=>r.ok===true),JSON.stringify(rs));assert.equal(rs.filter(r=>!r.replayed).length,1);assert.ok(rs.every(r=>!('emits' in r)));
 }
 const start=await food.authority.startLesson(f.id,{requestId:'lesson:start',foodId:dish.id});assert.equal(start.ok,true,JSON.stringify(start));
 const events=solution(start.task);f.advance(Math.ceil(Math.max(start.task.durationS*1000,events.at(-1).atMs)));
 const done=await food.authority.finishLesson(f.id,{requestId:'lesson:finish',lessonId:start.lessonId,events});assert.equal(done.ok,true,JSON.stringify(done));
 const stored=await f.db.tx(q=>readI1So(q,f.id));assert.deepEqual(Object.keys(stored.entries[dish.soId].stamps).sort(),['hoc','nem','tim']);
 assert.equal(food.counter.menuFor({shopType:'tra_da',jobId:dish.jobId,soState:stored}).length,0);
 assert.equal(f.pushes.filter(e=>e.kind==='v2.so.confirmed').length,3,'G16 confirms each new food stamp once');
 const before=structuredClone(f.pushes),rows=await f.db.query('SELECT * FROM v2_so_entry WHERE account_id=$1',[f.id]);
 const coll=createI1Collection({so:f.so});
 await assert.rejects(f.db.tx(async q=>{await coll.onCatches(q,f.id,[{soId:'so.ca.ca01',weightG:100}]);throw Error('forced rollback');}),/forced rollback/);
 assert.deepEqual((await f.db.query('SELECT * FROM v2_so_entry WHERE account_id=$1',[f.id])).rows,rows.rows);assert.deepEqual(f.pushes,before);
 let after;await f.db.tx(async q=>{after=await coll.onCatches(q,f.id,[{soId:'so.ca.ca01',weightG:100}]);assert.deepEqual(f.pushes,before);});
 await after();await after();assert.equal(f.pushes.filter(e=>e.kind==='v2.so.confirmed').length,4);
 throwProof=true;const bad=await food.authority.confirm(f.id,{requestId:'failed',foodId:food.catalog.foods[1].id,stage:'find',evidenceId:'trusted:bad'});assert.equal(bad.ok,false);
 // Fail AFTER G16 has written its stamp, at G4's durable receipt insert.
 // Neither the canonical stamp nor the deferred G16 push may escape rollback.
 throwProof=false;const other=food.catalog.foods.find(d=>d.soId!==dish.soId),beforeRollback=structuredClone(f.pushes);
 await f.db.exec("CREATE FUNCTION i1b_fail_food_receipt() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'i1b receipt rollback'; END $$; CREATE TRIGGER i1b_food_rollback BEFORE INSERT ON v2_so_receipt FOR EACH ROW EXECUTE FUNCTION i1b_fail_food_receipt()");
 const failed=await food.authority.confirm(f.id,{requestId:'receipt:rollback',foodId:other.id,stage:'find',evidenceId:'trusted:rollback'});
 assert.equal(failed.ok,false);assert.equal(await f.db.one('SELECT 1 FROM v2_so_entry WHERE account_id=$1 AND entry_id=$2',[f.id,other.soId]),null);assert.deepEqual(f.pushes,beforeRollback);
 await f.db.exec('DROP TRIGGER i1b_food_rollback ON v2_so_receipt; DROP FUNCTION i1b_fail_food_receipt()');
 const retry=await food.authority.confirm(f.id,{requestId:'receipt:rollback',foodId:other.id,stage:'find',evidenceId:'trusted:rollback'});
 assert.equal(retry.ok,true);assert.equal(f.pushes.length,beforeRollback.length+1);
});

test('I1b G6 real finish reconciles committed catches into G16 on same q once across eight concurrent calls',async t=>{
 const window=cupWeek(WEEKLY_CUPS,Date.parse('2026-11-02T00:00:00+07:00')).windows.fishing;
 const f=await setup(t,Math.ceil(window.startMs+realMsUntilGameHour(window.startMs,10))),collection=createI1Collection({so:()=>f.so,service:()=>service});let rollback=true;
 const service=createServiceJobs4({db:f.db,now:f.now,soProvider:collection.soProvider,onCatches:async(q,id,rows)=>{
  const after=await collection.onCatches(q,id,rows);assert.equal(f.pushes.length,0);if(rollback)throw Error('forced catch rollback');return after;
 }});
 const club=randomUUID();await f.db.query("INSERT INTO game.clubs(id,name,badge) VALUES($1,'Hội câu thử','{}')",[club]);
 await f.db.query("INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,'leader',$3)",[f.id,club,new Date(f.now()-86400000)]);
 await f.db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'google',$2)",[f.id,'i1b:fish:'+f.id]);
 await registerTalents(f.app);await registerCups(f.app,{enabled:true,now:f.now,sources:collection.sources});
 const cups=f.app.get('clubCups'),entry=await cups.register(f.id,{kind:'fishing',reqId:randomUUID()});
 const ctx=serviceContext(),jobs=createJobs4({db:f.db,tables,plugins:servicePlugins,now:f.now,policies:{ngu_dan_song:{offerContext:()=>({now:f.now()})}}});
 const o=(await jobs.offers(f.id,ctx)).find(o=>o.jobId==='ngu_dan_song');assert.equal(o.available,true);
 await jobs.accept(f.id,{taskId:o.taskId,reqId:1},ctx);const events=serviceLog(o.task);f.advance(events.at(-1).atMs);
 const done=await jobs.finish(f.id,{taskId:o.taskId,reqId:2,events},ctx);assert.equal(done.valid,true);assert.ok(done.money>0);
 const event={accountId:f.id,shiftId:o.taskId,jobId:o.jobId,quality:done.quality,valid:true,amount:done.money};
 await assert.rejects(service.recordCatches(event),/forced catch rollback/);assert.equal(f.pushes.length,0);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_fish_catch')).n,0);
 await cups.tick();assert.equal((await f.db.one('SELECT score FROM v2_cup_entry WHERE id=$1',[entry.entryId])).score,null);
 rollback=false;const results=await Promise.all(Array.from({length:8},()=>service.recordCatches(event)));
 assert.equal(results.filter(r=>r.inserted>0).length,1);const rows=await f.db.tx(q=>collection.sources.fishCatches(q,{accountIds:[f.id],fromMs:0,toMs:f.now()+1}));assert.ok(rows.length>0);
 const confirmed=(await f.so.state(f.id)).entries;assert.ok(Object.keys(confirmed).every(id=>id.startsWith('so.ca.')));assert.equal(f.pushes.filter(e=>e.kind==='v2.so.confirmed').length,Object.keys(confirmed).length);
 const before=structuredClone(f.pushes);await service.recordCatches(event);await service.syncCatches(f.id);assert.deepEqual(f.pushes,before);
 await cups.tick();const score=await f.db.one('SELECT score,revision FROM v2_cup_entry WHERE id=$1',[entry.entryId]);
 const count=WEEKLY_CUPS.rows.find(r=>r.kind==='fishing').fishCount;
 assert.equal(Number(score.score),rows.map(r=>r.massG).sort((a,b)=>b-a).slice(0,count).reduce((a,b)=>a+b,0));
 await cups.tick();assert.deepEqual(await f.db.one('SELECT score,revision FROM v2_cup_entry WHERE id=$1',[entry.entryId]),score);
});

test('I1b service cards come only from committed confirmed G16 story and place evidence',async t=>{
 const f=await setup(t),collection=createI1Collection({so:f.so});
 await f.so.confirm(f.id,'so.cong_trinh.ct01',{kind:'proximity'});
 await f.so.confirm(f.id,'so.stories.cc01',{kind:'story'});
 await f.so.confirm(f.id,'so.ca.ca01',{kind:'catch',weightG:200});
 assert.deepEqual((await f.db.tx(q=>collection.soProvider(q,f.id))).sort(),['so.cong_trinh.ct01','so.stories.cc01']);
 await assert.rejects(f.db.tx(async q=>{await f.so.confirm(f.id,'so.stories.cc02',{kind:'story'},q);throw Error('story rollback');}),/story rollback/);
 assert.deepEqual((await f.db.tx(q=>collection.soProvider(q,f.id))).sort(),['so.cong_trinh.ct01','so.stories.cc01']);
});
