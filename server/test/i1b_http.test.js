import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices} from '../src/app.js';
import {ledger} from '../src/game/quest3_store.js';
import {createI1JobComposition} from '../src/game/v2/integration/jobs.js';
import {createServiceJobs4} from '../src/game/jobs4/service.js';
import {register} from '../src/api/jobs4.js';
import {fixture as transportFixture,recording} from '../../tests/v2/helpers/g5g_fixture.mjs';
import {atHour,serviceLog} from '../../tests/v2/g6f_contract.test.mjs';
import {solution} from '../../tests/v2/g4f_fixtures.test.mjs';
import {inputs as portInputs} from '../../tests/v2/g3h_acceptance.test.mjs';
import {register as registerTalents} from '../src/api/talents.js';
import {jobShifts} from '../src/game/club_cups.js';
import {createRepBoards} from '../src/game/rep_boards.js';
import {createI1JobWeather} from '../src/game/v2/integration/weather.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {shiftModifiers} from '../../js/shared/v2/jobs/rank.js';
import {gameTime,gameHourFloat} from '../../js/shared/v2/clock.js';
import {zoneOf} from '../../js/shared/v2/world/objects.js';
import {streetEventsAt} from '../../js/shared/v2/world/street.js';
import {shiftPay} from '../../js/shared/v2/econ.js';
import {register as registerCups} from '../src/api/cups.js';
import {createI1Collection} from '../src/game/v2/integration/collection.js';
import {cupWeek} from '../../js/shared/v2/cups/rules.js';
import {WEEKLY_CUPS} from '../../js/shared/v2/rep.js';
import {realMsUntilGameHour} from '../../js/shared/v2/clock.js';
import {randomUUID} from 'node:crypto';

async function setup(t,{weather,onTask=()=>{},context}={}){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);t.after(()=>db.close());
 let at=atHour(10),position={x:0,z:0};const routes=new Map(),account=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-96*3600000)])).id;
 await db.tx(q=>ledger(q,account,'i1seed:'+account,'fixture',1000000));
 const authority={canPlay:true};
 const ctx=()=>({...authority,age:'18+',dailyLimitReached:false,accountCreatedAt:at-96*3600000,position,jobIdleMs:0});
 const session={state:'active',lastAcceptT:at,entity:{x:0,z:0,spd:0,yaw:0},channel:1};
 const stop=[],bus={on:()=>()=>{},emit(){}},app={...createServices(),db,nowMs:()=>at,config:{v2:{enabled:true}},bus,
  onStop:fn=>stop.push(fn),http:{get:(p,h)=>routes.set('GET '+p,h),post:(p,h)=>routes.set('POST '+p,h)},timers:{every:()=>()=>{}}};
 for(const [n,v]of Object.entries({auth:{verifyAccess:async()=>({sub:account})},quest3Authority:{context:ctx},social:{sessionOf:()=>session},sessions:{byAccount:new Map([[account,session]])},playtime:{usedTodayS:()=>0},v2bus:bus}))app.provide(n,v);
 // Real G19 params/state service; completion subscription remains its own.
 await registerTalents(app);
 app.provide('jobs4Service',createServiceJobs4({db,now:()=>at,soProvider:async()=>[]}));
 const f=transportFixture(),c=await createI1JobComposition(app,{weather,tables:{jobs_transport:f.table},transportPorts:f.ports});
 const plugins=c.plugins.map(p=>({...p,makeTask:(seed,rank,ctx)=>{onTask(p.id,ctx);return p.makeTask(seed,rank,ctx);}}));
 await register(app,{enabled:true,tables:c.tables,plugins,policies:c.policies,context:context??c.context});
 const http=createServer(async(req,res)=>{
  let data='';for await(const b of req)data+=b;
  try{const handler=routes.get(req.method+' '+req.url);if(!handler){res.statusCode=404;return res.end();}
   const result=await handler({headers:req.headers,json:data?JSON.parse(data):undefined});res.setHeader('content-type','application/json');res.end(JSON.stringify(result));
  }catch(e){res.statusCode=e.status??500;res.end(JSON.stringify({error:e.message}));}
 });
 await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));t.after(async()=>{await new Promise(resolve=>http.close(resolve));for(const fn of stop.reverse())await fn();});
 const call=async(path,body)=>{const r=await fetch(`http://127.0.0.1:${http.address().port}${path}`,{method:body?'POST':'GET',headers:{authorization:'Bearer test','content-type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json()};};
 const offer=async id=>{const response=await call('/v1/jobs4');assert.equal(response.status,200,JSON.stringify(response));return response.body.jobs.find(o=>o.jobId===id);};
 const time=value=>{at=value;session.lastAcceptT=at;},place=p=>{position=p;Object.assign(session.entity,p);};
 return {app,db,account,c,call,offer,time,place,authority,now:()=>at};
}

test('I1b HTTP authority validates identity before the strict two-key context port',async t=>{
 let calls=0,extra={weather:jobWeather(null),streetEvents:[]};
 const f=await setup(t,{context:async(_id,ctx)=>{calls++;assert.equal(ctx.canPlay,true);return extra;}});
 f.authority.canPlay=false;assert.equal((await f.call('/v1/jobs4')).status,403);assert.equal(calls,0);
 f.authority.canPlay=true;await f.db.query("UPDATE accounts SET age_band='u12' WHERE id=$1",[f.account]);
 assert.equal((await f.call('/v1/jobs4')).status,403);assert.equal(calls,0);
 await f.db.query("UPDATE accounts SET age_band='18+' WHERE id=$1",[f.account]);
 for(const forbidden of ['position','age','canPlay','soUnlocked']){
  extra={weather:jobWeather(null),streetEvents:[],[forbidden]:true};
  assert.equal((await f.call('/v1/jobs4')).status,503,forbidden);
 }
 extra={weather:jobWeather(null),streetEvents:[]};assert.equal((await f.call('/v1/jobs4')).status,200);assert.equal(calls,5);
});

test('I1b real HTTP four families score and pay one durable task; far transport finish pays zero',async t=>{
 const f=await setup(t);
 for(const [id,logs]of [['hoa_tieu',portInputs],['phu_bep',solution],['giao_hang',recording],['sua_xe',serviceLog]]){
  f.time(atHour(10));f.place({x:0,z:0});
  const o=await f.offer(id);assert.equal(o.available,true,JSON.stringify(o));
  const accepted=await f.call('/v1/jobs4/accept',{taskId:o.taskId,reqId:1});assert.equal(accepted.status,200,JSON.stringify(accepted));
  const raw=logs(o.task),events=Array.isArray(raw)?raw:raw.events;
  f.time(f.now()+Math.ceil(Math.max(o.minDurationS*1000,events.at(-1).atMs)));
  if(id==='giao_hang'){const end=events.filter(e=>e.kind==='tel').at(-1).payload;f.place({x:end.x,z:end.z});}
  const r=await f.call('/v1/jobs4/finish',{taskId:o.taskId,reqId:2,events});assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.body.valid,true,JSON.stringify(r));assert.ok(r.body.money>0);
  const replay=await f.call('/v1/jobs4/finish',{taskId:o.taskId,reqId:2,events});assert.equal(replay.body.replay,true);
  const rows=await f.db.query("SELECT amount FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage' AND idempotency_key=$2",[f.account,'job4:'+o.taskId]);assert.equal(rows.rows.length,1);assert.equal(Number(rows.rows[0].amount),r.body.money);
  const cup=await f.db.tx(q=>jobShifts(q,{accountIds:[f.account],jobId:id,fromMs:0,toMs:f.now()+1}));assert.equal(cup.length,1);
 }
 const boards=createRepBoards({db:f.db,tables:f.c.tables,now:f.now});await boards.refresh();
 for(const job of ['hoa_tieu','phu_bep','giao_hang','sua_xe']){
  const board=await boards.board(f.account,{board:'job_skill',job});
  assert.equal(board.me.unranked,true);assert.equal(board.me.have,1,'replay counts once below the real G17 ranking threshold');
 }
 f.time(atHour(10));f.place({x:0,z:0});const o=await f.offer('giao_hang');await f.call('/v1/jobs4/accept',{taskId:o.taskId,reqId:3});
 const events=recording(o.task);f.time(f.now()+events.at(-1).atMs);f.place({x:50000,z:50000});
 const bad=await f.call('/v1/jobs4/finish',{taskId:o.taskId,reqId:4,events});assert.equal(bad.status,200);assert.equal(bad.body.money,0);assert.equal(bad.body.valid,false);
});

test('I1b one bound rain snapshot reaches G2, G3, G4 and G6 plus transport; real G19 params reach makeTask',async t=>{
 const source=await createI1JobWeather(),seen=new Map();let calls=0;
 const f=await setup(t,{weather:{snapshot:at=>{calls++;return source.snapshot(at);}},onTask:(id,ctx)=>seen.set(id,ctx)});
 await f.db.query("INSERT INTO game.talent_nodes(account_id,node_id,learned_at) VALUES($1,'craft.t1',$2)",[f.account,f.now()]);
 const probe=source.diagnostics().samples.find(p=>p.weather.rain);f.time(probe.at);
 await f.call('/v1/jobs4');assert.equal(calls,1,'one sample for the whole real HTTP offer operation');
 for(const ctx of seen.values())assert.deepEqual(ctx.weather,probe.weather);
 assert.deepEqual(seen.get('phu_bep').talent,{previewCount:3});
 const raw=f.c.plugins.find(p=>p.id==='phu_bep').makeTask(17,'hoc_viec',{...seen.get('phu_bep'),gameHour:10});
 assert.equal(raw.params.conditions.weather,probe.weather.key??probe.weather.kind);
 const fishing=f.c.plugins.find(p=>p.id==='ngu_dan_song').makeTask(17,'hoc_viec',{...seen.get('ngu_dan_song'),position:{x:-441.9,z:-58.8},gameHour:10});
 assert.equal(fishing.offer.weather.state,probe.weather.kind);assert.equal(fishing.offer.weather.wind,source.snapshot(probe.at).state.wind);
 const transport=f.c.plugins.find(p=>p.id==='giao_hang').makeTask(17,'hoc_viec',{...seen.get('giao_hang'),gameHour:10});
 assert.equal(transport.weather.rain,true);
 const p=f.c.plugins.find(p=>p.id==='boc_xep').makeTask(17,'hoc_viec',{...seen.get('boc_xep'),gameHour:10});assert.equal(p.route,'warehouse');
});

test('I1b trusted street occurrences reach actual accept and settlement with the unchanged modifier cap',async t=>{
 const f=await setup(t),position={x:0,z:0},zone=zoneOf(f.c.tables,position.x,position.z);
 let at,event;
 for(let i=0;i<7*24*60&&!event;i++){
  at=Date.UTC(2026,10,7)+i*60000;const rows=streetEventsAt(f.c.tables,zone,at);
  if(rows.some(r=>shiftModifiers(f.c.tables,{jobId:'phu_bep',gameHour:gameHourFloat(at),weather:jobWeather({state:'showers'}),streetEvents:[r]}).length>
    shiftModifiers(f.c.tables,{jobId:'phu_bep',gameHour:gameHourFloat(at),weather:jobWeather({state:'showers'})}).length))event=rows;
 }
 assert.ok(event,'published street schedule must include a food occurrence');f.time(at);f.place(position);
 const o=await f.offer('phu_bep');assert.equal(o.available,true,JSON.stringify(o));
 const expected=shiftModifiers(f.c.tables,{jobId:'phu_bep',gameHour:gameHourFloat(at),weather:f.c.weather.sample(at),streetEvents:event});assert.deepEqual(o.modifiers,expected);
 await f.call('/v1/jobs4/accept',{taskId:o.taskId,reqId:1});
 assert.deepEqual((await f.db.one('SELECT modifiers FROM v2_jobs4_task WHERE task_id=$1',[o.taskId])).modifiers,expected);
 const events=solution(o.task);f.time(at+Math.ceil(Math.max(o.minDurationS*1000,events.at(-1).atMs)));
 const result=await f.call('/v1/jobs4/finish',{taskId:o.taskId,reqId:2,events});assert.equal(result.body.valid,true,JSON.stringify(result));
 const args={rank:o.rank,seconds:result.body.verifiedMinutes*60,quality:result.body.quality,minutesWorkedToday:0,earnedToday:0,dailyCap:f.c.tables.economy.dailyCaps.later,afkMs:0,groupRealPlayers:1};
 assert.equal(result.body.money,shiftPay(f.c.tables.economy,{...args,modifiers:expected}));
 const crowded=shiftModifiers(f.c.tables,{jobId:'banh_da_cua',gameHour:5,weather:jobWeather({state:'cold'}),streetEvents:event});
 assert.ok(crowded.reduce((a,b)=>a+b,0)>.35);assert.equal(shiftPay(f.c.tables.economy,{...args,modifiers:crowded}),shiftPay(f.c.tables.economy,{...args,modifiers:[.35]}));
});

test('I1b G19 slot refusal precedes G5 rental on ordinary and group start; eight accepts charge once',async t=>{
 const f=await setup(t),o=await f.offer('taxi');assert.equal(o.available,true,JSON.stringify(o));
 const slot=()=>f.db.query('INSERT INTO game.talent_work_slots(account_id,instance_id,from_ms,to_ms) VALUES($1,$2,$3,$4)',[f.account,'i1fixture',f.now(),f.now()+600000]);
 await slot();let r=await f.call('/v1/jobs4/accept',{taskId:o.taskId,reqId:1});assert.equal(r.status,409);assert.equal(r.body.error,'work_slot_conflict');
 const rents=async()=>Number((await f.db.one("SELECT count(*) n FROM wallet_ledger WHERE account_id=$1 AND source='job4_rental'",[f.account])).n);
 assert.equal(await rents(),0);await f.db.query('DELETE FROM game.talent_work_slots WHERE account_id=$1',[f.account]);
 const replies=await Promise.all(Array.from({length:8},()=>f.call('/v1/jobs4/accept',{taskId:o.taskId,reqId:2})));assert.ok(replies.every(r=>r.status===200));assert.equal(await rents(),1);
 f.time(f.now()+61*60000);f.place({x:0,z:0});
 const party=(await f.db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[f.account])).id;await f.db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[f.account,party]);
 const g=await f.call('/v1/jobs4/group/create',{jobId:'taxi',role:'tai_xe',reqId:3});assert.equal(g.status,200,JSON.stringify(g));
 await slot();r=await f.call('/v1/jobs4/group/start',{groupId:g.body.groupId,reqId:4});assert.equal(r.status,409,JSON.stringify(r));assert.equal(r.body.error,'work_slot_conflict');assert.equal(await rents(),1);
 await f.db.query('DELETE FROM game.talent_work_slots WHERE account_id=$1',[f.account]);
 const started=await Promise.all(Array.from({length:8},()=>f.call('/v1/jobs4/group/start',{groupId:g.body.groupId,reqId:4})));
 assert.ok(started.every(r=>r.status===200),JSON.stringify(started));assert.equal(await rents(),2,'expired G5 lease is charged exactly once by group start');
});

test('I1b real cups reads the paid G2 task once across HTTP finish replay and repeated refresh',async t=>{
 const f=await setup(t);let week;
 for(let n=0;n<8;n++){
  week=cupWeek(WEEKLY_CUPS,Date.parse('2026-11-02T00:00:00+07:00')+n*7*86400000);
  if(week.days.find(d=>d.kind==='job').jobId==='banh_da_cua')break;
 }
 assert.equal(week.days.find(d=>d.kind==='job').jobId,'banh_da_cua');
 f.time(Math.ceil(week.weekStartMs+realMsUntilGameHour(week.weekStartMs,6)));
 const club=randomUUID();await f.db.query("INSERT INTO game.clubs(id,name,badge) VALUES($1,'Hội thử việc','{}')",[club]);
 await f.db.query("INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,'leader',$3)",[f.account,club,new Date(f.now()-86400000)]);
 await f.db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'google',$2)",[f.account,'i1b:cup:'+f.account]);
 const collection=createI1Collection({service:f.app.get('jobs4Service')});
 await registerCups(f.app,{enabled:true,now:f.now,sources:collection.sources});
 const entry=await f.call('/v1/cups/register',{kind:'job',reqId:randomUUID()});assert.equal(entry.status,200,JSON.stringify(entry));
 const o=await f.offer('banh_da_cua');assert.equal(o.available,true,JSON.stringify(o));
 await f.call('/v1/jobs4/accept',{taskId:o.taskId,reqId:1});const events=solution(o.task);
 f.time(f.now()+Math.ceil(Math.max(o.minDurationS*1000,events.at(-1).atMs)));
 const done=await f.call('/v1/jobs4/finish',{taskId:o.taskId,reqId:2,events});assert.equal(done.body.valid,true,JSON.stringify(done));assert.ok(done.body.money>0);
 await f.app.get('clubCups').tick();
 const snapshot=()=>f.db.one('SELECT score,revision,detail FROM v2_cup_entry WHERE id=$1',[entry.body.entryId]),before=await snapshot();
 assert.equal(Number(before.score),done.body.quality);
 const task=await f.db.one('SELECT id FROM v2_jobs4_task WHERE task_id=$1',[o.taskId]);assert.equal(before.detail.result.shiftId,task.id);
 assert.equal((await f.call('/v1/jobs4/finish',{taskId:o.taskId,reqId:2,events})).body.replay,true);
 await f.app.get('clubCups').tick();assert.deepEqual(await snapshot(),before);
});
