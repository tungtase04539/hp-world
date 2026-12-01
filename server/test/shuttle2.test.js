await import('../../tests/net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {createDb}=await import('../src/db/db.js');
const {migrate}=await import('../src/db/migrate.js');
const {createShuttle}=await import('../src/game/shuttle2.js');
const {createTalents}=await import('../src/game/talent/core.js');
const {createLifeEvidence}=await import('../src/game/talent/life-evidence.js');
const {createRun}=await import('../../js/shared/shuttle_sim.js');
const {LIFE_POINTS}=await import('../../js/shared/life.js');
const {ledger}=await import('../src/game/quest3_store.js');
async function setup(t){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 let clock=Date.now(),pos={...LIFE_POINTS.find(p=>p.id==='shuttle-opera'),mode:0},e;
 const talents=createTalents({db,now:()=>clock,authority:{verifyFact:(q,f)=>e.verify(q,f)}});
 e=createLifeEvidence({now:()=>clock,append:(q,f)=>talents.observe(q,f)});
 db.talentHooks={lifeRun:e.run,lifeBonus:e.bonus,lifeParameters:async()=>({shuttleWindowMs:300})};
 const violations=[],session={accountId:id},svc=createShuttle({db,position:()=>pos,now:()=>clock,sessions:{byAccount:new Map([[id,session]])},anticheat:{recordViolation:(s,k,d)=>violations.push([s,k,d])}});
 const call=(action,b={})=>svc.command(id,{action,requestId:crypto.randomUUID(),...b});
 const seedProgress=async()=>{for(let l=1;l<=5;l++)await db.query("INSERT INTO shuttle_progress(account_id,level,bits) VALUES($1,$2,7) ON CONFLICT(account_id,level) DO UPDATE SET bits=7",[id,l]);};
 const log=start=>{const r=createRun(start.level,{seed:start.seed,windowPct:start.windowPct,assist:start.assist,offsetMs:start.offsetMs}),inputs=[];while(!r.result().ended&&inputs.length<100){const f=r.next(),i=[f.due+start.offsetMs,f.calledReceiver,f.pigeonBlocks.length?1:0];inputs.push(i);r.press({t:i[0],aim:i[1],flags:i[2]});}return {r,inputs};};
 const finish=async(start,extra={})=>{const {r,inputs}=log(start);clock+=r.result().simMs+10;return call('finish',{runId:start.runId,inputs,...extra});};
 return {db,id,svc,call,finish,log,violations,talents,e,seedProgress,advance:n=>clock+=n,now:()=>clock,setPos:p=>{pos=p;}};
}
test('start gates, settings frozen at start, idempotent starts and real-time minimum',async t=>{
 const f=await setup(t);let state=await f.call('state');assert.equal(state.windowPct,.25);assert.equal(state.totalStars,0);
 await assert.rejects(f.call('start',{level:2}),/previous_level/);await assert.rejects(f.call('start',{level:6}),/need_stars/);await assert.rejects(f.call('start',{level:9}),/not_available/);await assert.rejects(f.call('start',{level:'daily'}),/not_available/);
 f.setPos({x:-.99,z:102,mode:0});await assert.rejects(f.call('start',{level:1}),/come_closer/);
 f.setPos({x:-9,z:102,mode:4});await assert.rejects(f.call('start',{level:1}),/on_foot_only/);f.setPos({x:-9,z:102,mode:0});
 const requestId=crypto.randomUUID(),start=await f.call('start',{level:1,requestId,assist:true,offsetMs:40});assert.deepEqual(await f.call('start',{level:1,requestId,assist:true,offsetMs:40}),start);
 const {r,inputs}=f.log(start);await assert.rejects(f.call('finish',{runId:start.runId,inputs}),/finish_too_fast/);f.advance(r.result().simMs);
 const result=await f.call('finish',{runId:start.runId,inputs,assist:false,offsetMs:-80});assert.equal(result.bits,3);assert.equal(result.assist,true);assert.equal(result.offsetMs,40);assert.equal(result.bonusXp,15);
 await assert.rejects(f.call('start',{level:1,stars:3}),/bad_request/);
});
test('new stars pay exactly once per bit across receipts, requests and runs; clear bonus once',async t=>{
 const f=await setup(t),start=await f.call('start',{level:1}),result=await f.finish(start);
 assert.equal(result.ok,true);assert.equal(result.okCount,0);assert.equal(result.bits,7);assert.equal(result.money,1500);assert.equal(result.bonusXp,15);assert.equal(result.starsBefore,0);assert.equal(result.starsAfter,3);
 assert.deepEqual(await f.call('finish',{runId:start.runId,inputs:[]}),result);
 assert.equal((await f.finish(await f.call('start',{level:1}))).money,0);
 assert.equal((await f.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE source='shuttle_star'")).n,3);
 const keys=(await f.db.query("SELECT idempotency_key FROM wallet_ledger WHERE source='shuttle_star' ORDER BY idempotency_key")).rows.map(r=>r.idempotency_key);
 assert.deepEqual(keys,[0,1,2].map(bit=>'shuttle:star:'+f.id+':1:'+bit));
 assert.equal((await f.db.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[f.id])).xp,15);
 await f.seedProgress();const late=await f.finish(await f.call('start',{level:6}));assert.equal(late.bonusXp,25);
 const free=await f.call('start',{level:'free'});f.advance(20000);const fr=await f.call('finish',{runId:free.runId,inputs:[]});assert.equal(fr.money,0);
});
test('untrusted logs are bounded; empty L1/free returns promptly and gives no stars',async t=>{
 const f=await setup(t);for(const level of [1,'free']){const start=await f.call('start',{level});f.advance(10000);const at=performance.now();const r=await f.call('finish',{runId:start.runId,inputs:[]});assert.ok(performance.now()-at<50,'empty replay must be bounded');assert.equal(r.bits,0);}
 const start=await f.call('start',{level:1});for(const inputs of [[[2,0,0],[1,0,0]],Array.from({length:601},()=>[0,0,0]),[[0,8,0]],[[0,0,2]]])await assert.rejects(f.call('finish',{runId:start.runId,inputs}),/bad_inputs/);
 await f.call('abandon',{runId:start.runId});await assert.rejects(f.call('finish',{runId:start.runId,inputs:[]}),/run_closed/);
});
test('pause time earns no XP and the real clock may exceed thirty minutes',async t=>{
 const f=await setup(t);await f.seedProgress();await f.db.query('INSERT INTO shuttle_progress(account_id,level,bits) VALUES($1,6,7)',[f.id]);const start=await f.call('start',{level:7});f.advance(60*60000);
 const r=await f.finish(start),fact=await f.db.one("SELECT fact FROM game.talent_life_facts WHERE account_id=$1 AND source_id=$2",[f.id,'life:shuttle_run:'+start.runId]);
 assert.equal(r.simMs,30000);assert.equal(fact.fact.toMs-fact.fact.fromMs,30000);assert.equal(fact.fact.toMs,f.now());assert.equal(fact.fact.activeSeconds,30);assert.ok(fact.fact.evidence.afkMs<300000);assert.equal(r.playXp,2);
});
test('precision evidence at 200 perfect kicks or a tight error distribution, no reward penalty',async t=>{
 const f=await setup(t);await f.db.query('INSERT INTO shuttle_stats(account_id,kicks,perfect,err_count,err_sum,err_square_sum) VALUES($1,195,195,195,0,0)',[f.id]);
 const r=await f.finish(await f.call('start',{level:1}));assert.equal(r.money,1500);assert.equal(f.violations.length,1);assert.equal(f.violations[0][1],'shuttle_precision');assert.equal(f.violations[0][2].reason,'perfect_rate');
 await f.finish(await f.call('start',{level:1}));assert.equal(f.violations.length,1);
 await f.db.query('UPDATE shuttle_stats SET kicks=95,perfect=50,err_count=95,err_sum=0,err_square_sum=0,flagged_at=NULL WHERE account_id=$1',[f.id]);await f.finish(await f.call('start',{level:1}));assert.equal(f.violations.at(-1)[2].reason,'error_distribution');
});
test('repeat cap clips at 0/1500/3500/4000, is key-idempotent; erase includes duo tombstones',async t=>{
 const f=await setup(t);for(const total of [0,1500,3500,4000]){
  await f.db.query('DELETE FROM wallet_ledger WHERE account_id=$1',[f.id]);if(total)await f.db.tx(q=>ledger(q,f.id,'fixture:'+total,'shuttle_daily',total,'shuttle','income'));
  const key='shuttle:daily:'+f.id+':'+total,pay=await f.db.tx(q=>f.svc.payRepeatable(q,f.id,key,'shuttle_duo',1500));assert.equal(pay,Math.min(1500,4000-total));assert.equal(await f.db.tx(q=>f.svc.payRepeatable(q,f.id,key,'shuttle_duo',1500)),pay);
 }
 const other=(await f.db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await f.db.query("INSERT INTO shuttle_duo_log(match_id,day,mode,a,b,score) VALUES($1,current_date,'rally',$2,$3,'{}')",[crypto.randomUUID(),f.id,other]);
 await f.db.query('INSERT INTO shuttle_daily(account_id,day,template) VALUES($1,current_date,0)',[f.id]);await f.finish(await f.call('start',{level:1}));
 await f.db.tx(q=>f.svc.erase(q,f.id));for(const table of ['shuttle_duo_log','shuttle_daily','shuttle_runs','shuttle_stats','shuttle_progress','shuttle_free'])assert.equal((await f.db.one('SELECT count(*)::int AS n FROM '+table)).n,0);
});
test('bonus XP validates sources, deduplicates, survives both ordinary and group recomputation',async t=>{
 const f=await setup(t);for(const [source,sec,xp] of [['life:shuttle_clear:1',180,15],['life:shuttle_clear:6',300,25],['life:shuttle_daily:2026-11-16',120,10]]){
  assert.equal((await f.db.tx(q=>f.svc.grantBonusXp(q,f.id,source,sec))).xpDelta,xp);assert.equal((await f.db.tx(q=>f.svc.grantBonusXp(q,f.id,source,sec))).xpDelta,0);
 }
 await assert.rejects(f.db.tx(q=>f.svc.grantBonusXp(q,f.id,'life:shuttle_clear:11',300)),/bad_payload/);
 const end=f.now();await f.db.tx(q=>f.e.run(q,{id:f.id,runId:crypto.randomUUID(),fromMs:end-120000,toMs:end,afkMs:2000}));
 assert.equal((await f.db.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[f.id])).xp,60);
 const fact={accountId:f.id,sourceId:'life:bonus:test',category:'sport',kind:'group_bonus',fromMs:end-120000,toMs:end,activeSeconds:120,evidence:{service:'life',entityId:'test'}};
 await f.db.tx(async q=>{await q.query('INSERT INTO game.talent_life_facts(account_id,source_id,scope,from_ms,to_ms,fact) VALUES($1,$2,$3,$4,$5,$6)',[f.id,fact.sourceId,'test',fact.fromMs,fact.toMs,JSON.stringify(fact)]);await f.talents.observe(q,fact);});
 assert.equal((await f.db.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[f.id])).xp,62);
 // An account with no bonus field retains the historical 1 XP / 12 seconds.
 await f.db.query('DELETE FROM game.talent_daily WHERE account_id=$1',[f.id]);await f.db.query('DELETE FROM game.talent_activity_intervals WHERE account_id=$1',[f.id]);await f.db.query('UPDATE game.talent_accounts SET xp=0 WHERE account_id=$1',[f.id]);
 await f.db.tx(q=>f.e.run(q,{id:f.id,runId:crypto.randomUUID(),fromMs:end-120000,toMs:end,afkMs:2000}));assert.equal((await f.db.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[f.id])).xp,10);
});
test('B hooks can control start seed and finish chips without editing A',async t=>{
 const f=await setup(t);await f.seedProgress();await f.db.query('INSERT INTO shuttle_progress(account_id,level,bits) VALUES($1,6,7)',[f.id]);
 f.svc.registerLevel('daily',{beforeStart:async(q,id,b,pos)=>{assert.equal(pos.x,-9);return {seed:123};},sim:(_id,opts)=>createRun(1,opts),afterFinish:async()=>({chips:['daily-fixture']})});
 const s=await f.call('start',{level:'daily'});assert.equal(s.seed,123);const r=createRun(1,{seed:123}),inputs=[];while(!r.result().ended){const n=r.next();inputs.push([n.due,0,0]);r.press({t:n.due,aim:0,flags:0});}f.advance(r.result().simMs);assert.deepEqual((await f.call('finish',{runId:s.runId,inputs})).chips,['daily-fixture']);
});
