await import('../../tests/net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {createDb}=await import('../src/db/db.js');
const {migrate}=await import('../src/db/migrate.js');
const {createShuttle}=await import('../src/game/shuttle2.js');
const {extend}=await import('../src/game/shuttle2_ext_b.js');
const {createRun}=await import('../../js/shared/shuttle_sim.js');
const {dailyFor,vnDay}=await import('../../js/shared/shuttle_daily.js');
const {createTalents}=await import('../src/game/talent/core.js');
const {createLifeEvidence}=await import('../src/game/talent/life-evidence.js');
const {SHUTTLE_COURT}=await import('../../js/shared/shuttle_court.js');
async function fixture(t){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);let clock=Date.parse('2026-11-16T05:00:00Z');while(dailyFor(vnDay(clock)).template!==0)clock+=86400000;
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;let pos={x:-9,z:102,mode:0},e;
 const talents=createTalents({db,now:()=>clock,authority:{verifyFact:(q,f)=>e.verify(q,f)}});e=createLifeEvidence({now:()=>clock,append:(q,f)=>talents.observe(q,f)});db.talentHooks={lifeRun:e.run,lifeBonus:e.bonus,lifeParameters:async()=>({shuttleWindowMs:240})};
 const svc=createShuttle({db,position:()=>pos,now:()=>clock}),app={db,nowMs:()=>clock};extend(svc,app);
 const call=(action,b={},who=id)=>svc.command(who,{action,requestId:crypto.randomUUID(),...b});
 const log=start=>{const r=createRun(start.level,{seed:start.seed,windowPct:start.windowPct,offsetMs:start.offsetMs}),inputs=[];while(!r.result().ended&&inputs.length<500){const f=r.next(),row=[f.due,5,f.raised?0:1];inputs.push(row);r.press({t:row[0],aim:row[1],flags:row[2]});}return {r,inputs};};
 const finish=async start=>{const {r,inputs}=log(start);clock+=r.result().simMs+100;return call('finish',{runId:start.runId,inputs});};
 return {db,id,svc,call,finish,log,now:()=>clock,advance:ms=>clock+=ms,setClock:ms=>clock=ms,setPos:p=>pos=p};
}
test('daily attempts count at start, assist refused, idempotency, best and first success pay once',async t=>{
 const f=await fixture(t);assert.equal((await f.call('daily_state')).attemptsLeft,3);await assert.rejects(f.call('start',{level:'daily',assist:true}),/assist_not_allowed/);
 const requestId=crypto.randomUUID(),start=await f.call('start',{level:'daily',requestId});assert.deepEqual(await f.call('start',{level:'daily',requestId}),start);assert.equal((await f.call('daily_state')).attemptsLeft,2);
 const first=await f.finish(start);assert.equal(first.passed,true);assert.equal(first.bits,0);assert.deepEqual(first.chips,[{kind:'money',amount:1500},{kind:'xp',amount:10}]);
 assert.deepEqual(await f.call('finish',{runId:start.runId,inputs:[]}),first);assert.equal((await f.finish(await f.call('start',{level:'daily'}))).chips.length,0);
 const third=await f.call('start',{level:'daily'});f.advance(60000);const low=await f.call('finish',{runId:third.runId,inputs:[]});assert.equal(low.passed,false);assert.equal((await f.call('daily_state')).best,25);assert.equal((await f.call('daily_state')).attemptsLeft,0);await assert.rejects(f.call('start',{level:'daily'}),/daily_no_attempts/);
 assert.equal((await f.db.one("SELECT sum(amount)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='shuttle_daily'",[f.id])).n,1500);assert.equal((await f.db.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[f.id])).xp>=10,true);
 assert.equal((await f.db.one("SELECT count(*)::int AS n FROM game.talent_life_facts WHERE account_id=$1 AND source_id LIKE 'life:shuttle_daily:%'",[f.id])).n,1);
});
test('daily board contains friends and club only, max20, anonymous percentile hidden under20',async t=>{
 const f=await fixture(t),day=vnDay(f.now());await f.call('start',{level:'daily'});assert.equal((await f.call('daily_state')).topPct,null);
 const ids=[];for(let i=0;i<23;i++){const id=(await f.db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;ids.push(id);await f.db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,0,$2)',[id,'Ban'+i]);await f.db.query('INSERT INTO shuttle_daily(account_id,day,template,attempts,best) VALUES($1,$2,0,1,$3)',[id,day,100-i]);if(i<21)await f.db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,$3,'code')",[f.id,id,i+1]);}
 const state=await f.call('daily_state');assert.equal(state.board.length,20);assert.equal(state.topPct,100);assert.ok(state.board.every(r=>r.displayName.startsWith('Ban')&&Number(r.displayName.slice(3))<21));assert.deepEqual(state.board.map(r=>r.best),[...state.board.map(r=>r.best)].sort((a,b)=>b-a));assert.equal(JSON.stringify(state).includes(ids.at(-1)),false,'no global named board or account identifiers');
 await f.db.query('DELETE FROM friends WHERE account_id=$1',[f.id]);const club=(await f.db.one("INSERT INTO game.clubs(id,name,badge) VALUES($1,'Hoi Cau','{}') RETURNING id",[crypto.randomUUID()])).id;
 await f.db.query("INSERT INTO game.club_members(account_id,club_id,role) VALUES($1,$3,'leader'),($2,$3,'member')",[f.id,ids[0],club]);const clubState=await f.call('daily_state');assert.ok(clubState.board.some(r=>r.displayName==='Ban0'));assert.ok(clubState.board.every(r=>r.self||r.displayName==='Ban0'));
});
test('daily seed is frozen across midnight and net ladder checks the measured court',async t=>{
 const f=await fixture(t);f.setClock(Date.parse(vnDay(f.now())+'T16:59:50Z'));const start=await f.call('start',{level:'daily'}),day=vnDay(f.now());f.advance(60000);const result=await f.finish(start);assert.equal(result.passed,true);assert.equal((await f.db.one('SELECT rewarded FROM shuttle_daily WHERE account_id=$1 AND day=$2',[f.id,day])).rewarded,true);assert.equal((await f.call('daily_state')).attemptsLeft,3);
 for(let l=1;l<=8;l++)await f.db.query('INSERT INTO shuttle_progress(account_id,level,bits) VALUES($1,$2,7)',[f.id,l]);await assert.rejects(f.call('start',{level:9}),/come_to_net_court/);f.setPos({...SHUTTLE_COURT,mode:0});const net=await f.call('start',{level:9});const {r,inputs}=f.log(net);f.advance(r.result().simMs+100);const receipt=await f.call('finish',{runId:net.runId,inputs,winner:1}).catch(e=>e);assert.match(receipt.message,/bad_request/);const ok=await f.call('finish',{runId:net.runId,inputs});assert.equal(ok.passed,true);
});
