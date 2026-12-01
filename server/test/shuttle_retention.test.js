await import('../../tests/net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {createDb}=await import('../src/db/db.js');
const {migrate}=await import('../src/db/migrate.js');
const {createShuttle}=await import('../src/game/shuttle2.js');
const {register}=await import('../src/api/shuttle.js');
const {createRun}=await import('../../js/shared/shuttle_sim.js');
const {classifyRouteProbe}=await import('../scripts/route_census.mjs');

test('daily retention removes only receipts finished over thirty days ago and preserves rewards/caps',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,other=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 const now=Date.now(),day=86400000,svc=createShuttle({db,now:()=>now,position:()=>({x:-9,z:102,mode:0})});
 const call=(action,b={})=>svc.command(id,{action,requestId:crypto.randomUUID(),...b});
 const start=await call('start',{level:1}),run=createRun(1,start),inputs=[];
 while(!run.result().ended){const f=run.next();inputs.push([f.due,0,0]);run.press({t:f.due,aim:0,flags:0});}
 await db.query('UPDATE shuttle_runs SET started_at=$2 WHERE run_id=$1',[start.runId,new Date(now-60000)]);
 const receipt=await call('finish',{runId:start.runId,inputs});assert.equal(receipt.money,1500);
 await db.tx(q=>svc.payRepeatable(q,id,'retention:daily','shuttle_daily',3500));
 await db.query('INSERT INTO shuttle_daily(account_id,day,template,attempts,best,rewarded) VALUES($1,$2,0,3,10,true)',[id,new Date(now+7*3600000).toISOString().slice(0,10)]);
 const before=await call('state');
 const add=async(account,age,finishAge,result={abandoned:true})=>{
  const runId=crypto.randomUUID();await db.query("INSERT INTO shuttle_runs(run_id,account_id,request_id,level,seed,window_pct,started_at,finished_at,result) VALUES($1,$2,$3,'1',42,0,$4,$5,$6)",[runId,account,runId,new Date(now-age),finishAge===null?null:new Date(now-finishAge),finishAge===null?null:JSON.stringify(result)]);return runId;
 };
 const stale=await add(id,40*day,31*day,receipt),abandoned=await add(other,40*day,31*day),boundary=await add(id,31*day,30*day),recent=await add(id,40*day,day),open=await add(other,40*day,null);
 assert.equal(typeof svc.pruneRuns,'function','service exposes the scheduled retention operation');await svc.pruneRuns();
 const ids=(await db.query('SELECT run_id FROM shuttle_runs')).rows.map(r=>r.run_id);
 for(const gone of [stale,abandoned])assert.ok(!ids.includes(gone),'old finished/abandoned receipt removed');
 for(const kept of [start.runId,boundary,recent,open])assert.ok(ids.includes(kept),'recent finish, exact boundary and open run survive');
 assert.deepEqual(await call('finish',{runId:start.runId,inputs:[]}),receipt,'recent finish remains idempotent');assert.deepEqual(await call('state'),before);
 assert.equal((await db.one('SELECT attempts,rewarded FROM shuttle_daily WHERE account_id=$1',[id])).attempts,3);
 assert.equal(await db.tx(q=>svc.payRepeatable(q,id,'retention:duo','shuttle_duo',1500)),500,'VN-day cap survives deletion');
 const again=await call('start',{level:1});await db.query('UPDATE shuttle_runs SET started_at=$2 WHERE run_id=$1',[again.runId,new Date(now-60000)]);
 assert.equal((await call('finish',{runId:again.runId,inputs})).money,0,'stars never pay twice after receipt deletion');
});

test('shuttle route schedules daily cleanup and distinguishes the daily cap from eligibility',async()=>{
 const timers=[],handlers=new Map(),services=new Map([['sessions',{byAccount:new Map()}],['auth',{verifyAccess:async()=>({sub:'11111111-1111-4111-8111-111111111111'})}]]);let context={canPlay:false,dailyLimitReached:true};
 services.set('quest3Authority',{context:async()=>context});
 const app={db:{},has:k=>services.has(k),get:k=>services.get(k),provide:(k,v)=>services.set(k,v),timers:{every:(ms,name,fn)=>timers.push({ms,name,fn})},http:{post:(path,handler)=>handlers.set(path,handler)}};
 register(app);const cleanup=timers.find(t=>t.name==='shuttle_cleanup');assert.ok(cleanup,'production route wires retention');assert.equal(cleanup.ms,86400000);
 let calls=0;services.get('shuttle').pruneRuns=async()=>{calls++;};await cleanup.fn();assert.equal(calls,1);
 const req={headers:{authorization:'Bearer test-fixture'},json:{action:'state'}};
 await assert.rejects(handlers.get('/v1/shuttle')(req),e=>e.status===403&&e.code==='daily_limit');
 context={canPlay:false,dailyLimitReached:false};await assert.rejects(handlers.get('/v1/shuttle')(req),e=>e.status===403&&e.code==='not_eligible');
});

test('daily_limit remains a named eligibility refusal in the route census without hiding writes',()=>{
 const control={status:200,code:null},refused={status:403,code:'daily_limit'};
 assert.deepEqual(classifyRouteProbe('u18',control,refused),{outcome:'protected',reason:'named_auth_or_eligibility_rejection'});
 assert.deepEqual(classifyRouteProbe('u18',control,{...refused,effects:{changed:['shuttle_runs']}}),{outcome:'gap',reason:'rejected_with_side_effect'});
 assert.equal(classifyRouteProbe('u18',control,{status:403,code:'unknown_refusal'}).outcome,'gap');
 assert.equal(classifyRouteProbe('u18',refused,refused).reason,'failed_positive_control');
});
