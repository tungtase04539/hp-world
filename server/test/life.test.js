import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createLife } from '../src/game/life.js';
import { LIFE_POINTS,LAP_POINTS } from '../../js/shared/life.js';
import {parametersB} from '../src/game/talent/effects-b.js';
import {snapshot} from '../src/game/talent/store.js';
async function setup(t){
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
  const ids=[];for(let i=0;i<7;i++){const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;ids.push(id);await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,id]);}
  let clock=100000,hour=6;const positions=new Map(ids.map(id=>[id,{...LIFE_POINTS[0],mode:0}]));
  const opts={db,now:()=>clock,hour:()=>hour,position:id=>positions.get(id)};const svc=createLife(opts);
  const call=(id,action,point,extra={})=>svc.command(id,{action,point,requestId:crypto.randomUUID(),...extra});
  return {db,ids,positions,svc,opts,call,advance:n=>clock+=n,setHour:n=>hour=n};
}

test('TAL sport timing reaches real LIFE rhythm and shuttle authority without changing inventory or money',async t=>{
  const {db,ids:[id],positions,call,advance}=await setup(t);
  await db.query('INSERT INTO game.talent_accounts(account_id) VALUES($1)',[id]);
  db.talentHooks={lifeParameters:async(q,accountId,activity,base)=>parametersB(await snapshot(q,accountId,Date.now()),{activity},base).values};
  const exercise=LIFE_POINTS.find(p=>p.kind==='exercise');positions.set(id,{...exercise});
  await call(id,'exercise',exercise.id);advance(1200);
  assert.equal((await call(id,'beat',exercise.id)).progress.exercise.hits,0);
  await db.query("INSERT INTO game.talent_nodes VALUES($1,'sport.t1',0),($1,'sport.t2',0)",[id]);
  advance(1000);assert.equal((await call(id,'beat',exercise.id)).progress.exercise.hits,1);
  const shuttle=LIFE_POINTS.find(p=>p.kind==='shuttle');positions.set(id,{...shuttle});
  await call(id,'join',shuttle.id);advance(1850);
  assert.equal((await call(id,'kick',shuttle.id)).hits,1);
  await db.query('DELETE FROM game.talent_nodes WHERE account_id=$1',[id]);
  // The single-player shuttle returns automatically; next human return is due 3.2s later.
  advance(3450);await assert.rejects(call(id,'kick',shuttle.id),/missed/);
  await db.query("INSERT INTO game.talent_nodes VALUES($1,'sport.t3',0)",[id]);
  const chess=LIFE_POINTS.find(p=>p.kind==='chess');positions.set(id,{...chess});
  const started=await call(id,'join',chess.id,{clock:180000,npc:true});
  assert.deepEqual(started.game.clock,[216000,180000]);
  await db.query('DELETE FROM game.talent_nodes WHERE account_id=$1',[id]);
  assert.deepEqual((await call(id,'poll',chess.id)).game.clock,[216000,180000],'an in-progress clock is pinned, never compounded or reset on polls');
  assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance,100000);
});
test('D1 atomic coffee receipt, concurrent replay, conflicting intent and erasure cascade',async t=>{
  const {db,ids:[id],svc,call,positions,opts}=await setup(t),point=LIFE_POINTS[0].id;
  await call(id,'join',point);const b={action:'drink',point,item:'brown',requestId:crypto.randomUUID()};
  const result=await Promise.all(Array.from({length:4},()=>svc.command(id,b)));assert.ok(result.every(r=>r.progress.drink.balance===82000));
  assert.equal((await db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE source='life_drink'")).n,1);
  assert.equal(Number((await db.one("SELECT total_amount FROM economy_daily WHERE source='life_drink' AND flow='expense'")).total_amount),18000);
  positions.set(id,{x:99999,z:99999});assert.equal((await svc.command(id,b)).progress.drink.balance,82000);positions.set(id,{...LIFE_POINTS[0]});
  await assert.rejects(svc.command(id,{...b,item:'tea'}),/idempotency_conflict/);
  const noSeat=createLife({...opts,seated:()=>false});await assert.rejects(noSeat.command(id,{...b,requestId:crypto.randomUUID()}),/sit_first/);
  for(let i=0;i<4;i++)await call(id,'drink',point,{item:'milk'});
  await assert.rejects(call(id,'drink',point,{item:'milk'}),/insufficient_funds/);
  assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance,2000);
  await db.query('DELETE FROM accounts WHERE id=$1',[id]);assert.equal((await db.one('SELECT count(*)::int AS n FROM life_receipts')).n,0);assert.equal((await db.one('SELECT count(*)::int AS n FROM life_rooms')).n,0);
});
test('two online clients share legal moves, spectator read, wrong side rejected, restart and award',async t=>{
  const {db,ids:[a,b,c],positions,call,opts}=await setup(t),p=LIFE_POINTS.find(p=>p.kind==='chess');for(const id of[a,b,c])positions.set(id,{...p});
  await call(a,'join',p.id);await call(b,'join',p.id);
  await assert.rejects(call(b,'move',p.id,{from:27,to:36}),/wait_turn/);
  const r=await call(a,'move',p.id,{from:54,to:45});assert.equal(r.game.ply,1);
  assert.deepEqual(r.game.last,{from:54,to:45});assert.equal(r.game.moveLog[0].text,'Tốt 9 tiến 1');
  const before=(await call(c,'poll',p.id)).game;
  assert.deepEqual(before.last,r.game.last,'late spectator receives the authoritative last move');
  assert.deepEqual(before.moveLog,r.game.moveLog,'late spectator receives the same notation history');
  assert.equal((await call(c,'leave',p.id)).game.winner,null);
  assert.deepEqual((await call(c,'poll',p.id)).game,before);
  assert.equal(before.ply,1);await assert.rejects(call(c,'move',p.id,{from:27,to:36}),/join_first/);
  positions.set(c,{...p,channel:2});assert.equal((await call(c,'poll',p.id)).game,null);positions.set(c,{...p});
  await call(b,'move',p.id,{from:27,to:36});const restarted=createLife(opts);assert.equal((await restarted.command(a,{action:'poll',point:p.id,requestId:crypto.randomUUID()})).game.ply,2);
  const end=await call(b,'resign',p.id);assert.equal(end.game.winner,'red');await call(a,'poll',p.id);
  assert.equal((await db.one("SELECT value FROM life_achievements WHERE account_id=$1 AND achievement='garden_chess'",[a])).value,1);
  await call(a,'join',p.id,{npc:true,level:3});assert.equal((await call(b,'poll',p.id)).npc,true);
  await assert.rejects(call(b,'join',p.id),/full/);
  const ai=await call(a,'move',p.id,{from:54,to:45});assert.equal(ai.game.ply,2);assert.equal((await call(b,'poll',p.id)).game.ply,2);
});
test('server rejects forged completion, exercise spam, after-hours and distant presence; shuttle bounded at six',async t=>{
  const {ids,positions,call,advance,setHour}=await setup(t),p=LIFE_POINTS.find(p=>p.kind==='exercise');positions.set(ids[0],{...p});
  await assert.rejects(call(ids[0],'beat',p.id),/start_exercise/);await call(ids[0],'exercise',p.id);
  for(let i=0;i<16;i++){advance(1000);await call(ids[0],'beat',p.id);}
  await assert.rejects(call(ids[0],'beat',p.id),/too_fast/);await call(ids[0],'leave',p.id);await assert.rejects(call(ids[0],'beat',p.id),/join_first/);setHour(7);await assert.rejects(call(ids[0],'beat',p.id),/start_exercise/);
  const s=LIFE_POINTS.find(p=>p.kind==='shuttle');for(const id of ids)positions.set(id,{...s});
  for(const id of ids.slice(0,6))await call(id,'join',s.id);await assert.rejects(call(ids[6],'join',s.id),/full/);
  advance(1600);assert.equal((await call(ids[0],'kick',s.id)).hits,1);await assert.rejects(call(ids[0],'kick',s.id),/missed/);
  positions.set(ids[0],{x:9999,z:9999});await assert.rejects(call(ids[0],'poll',s.id),/come_closer/);
});
test('walking checks ordered waypoints, speed, morning and foot mode',async t=>{
  const {ids:[id],positions,call,advance,svc}=await setup(t),point='exercise-lake';
  positions.set(id,{...LAP_POINTS[0],mode:4});await assert.rejects(call(id,'walk',point),/on_foot_only/);
  positions.set(id,{...LAP_POINTS[0],mode:0});await call(id,'walk',point);
  positions.set(id,{...LAP_POINTS[1],mode:0});await assert.rejects(call(id,'walk',point),/walk_slowly/);advance(15000);const r=await call(id,'walk',point);assert.equal(r.progress.walk.next,2);
  positions.set(id,{...LAP_POINTS[1],mode:4});svc.observe();positions.set(id,{...LAP_POINTS[2],mode:0});await assert.rejects(call(id,'walk',point),/restart_lap/);
  positions.set(id,{...LAP_POINTS[0],mode:0});await call(id,'walk',point);
  let last;
  for(let i=1;i<LAP_POINTS.length;i++){
    const a=LAP_POINTS[i-1],b=LAP_POINTS[i],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1.5);
    for(let j=1;j<=steps;j++){positions.set(id,{x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps,mode:0});advance(500);svc.observe();}
    last=await call(id,'walk',point);
  }
  assert.ok(last.achievements.some(a=>a.achievement==='lake_lap'));assert.equal(last.progress.walk,null);
});
test('NPC return completing the tenth shuttle contact awards the player once',async t=>{
  const {ids:[id],positions,call,advance}=await setup(t),p=LIFE_POINTS.find(p=>p.kind==='shuttle');positions.set(id,{...p});await call(id,'join',p.id);
  for(let i=0;i<5;i++){advance(1600);await call(id,'kick',p.id);advance(1600);await call(id,'poll',p.id);}
  const r=await call(id,'poll',p.id);assert.equal(r.achievements.find(a=>a.achievement==='shuttle_ten').value,1);
});

// Advance a real UTC epoch while sampling every accepted half-second of walking.
test('VN real-time morning permits a complete lake lap and closes exactly at 07:00',async t=>{
  const {db,ids:[id],positions,advance,opts}=await setup(t);
  const epoch=Date.parse('2026-10-25T06:00:00+07:00')-opts.now();
  const svc=createLife({...opts,hour:undefined,now:()=>epoch+opts.now()});
  const call=()=>svc.command(id,{action:'walk',point:'exercise-lake',requestId:crypto.randomUUID()});
  positions.set(id,{...LAP_POINTS[0],mode:0});assert.equal((await call()).hour,6);
  let result;
  for(let i=1;i<LAP_POINTS.length;i++){
    const a=LAP_POINTS[i-1],b=LAP_POINTS[i],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1.5);
    for(let j=1;j<=steps;j++){positions.set(id,{x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps,mode:0});advance(500);svc.observe();}
    result=await call();
  }
  assert.ok(result.serverAt-epoch-100000>=180000);
  assert.ok(result.hour>6&&result.hour<7);
  assert.ok(result.achievements.some(a=>a.achievement==='lake_lap'));
  const end=createLife({...opts,hour:undefined,now:()=>Date.parse('2026-10-25T07:00:00+07:00')});
  await assert.rejects(end.command(id,{action:'walk',point:'exercise-lake',requestId:crypto.randomUUID()}),/morning_only/);
});
