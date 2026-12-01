import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createRepBoards} from '../src/game/rep_boards.js';
import {register} from '../src/api/rep.js';
import {createRouter} from '../src/http/router.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {jobBoardScore,BOARDS,weekKey} from '../../js/shared/v2/rep.js';
import {seededRandom} from '../../tests/v2/harness.mjs';
const tables={jobs:JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs.json',import.meta.url),'utf8'))};
const weekMs=7*86400000,defaultAt=Date.parse('2026-11-06T06:00:00Z');
let db,firstMigration;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});firstMigration=await migrate(db);});
after(async()=>{await db?.close();});
async function account({device=randomUUID(),via='token',name}={}){
 const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
 await db.query('INSERT INTO game.homes(account_id) VALUES($1)',[id]);
 if(device!==null)await addDevice(id,device,via);
 if(name)await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,0,$2)",[id,name]);
 return id;
}
async function addDevice(id,device,via='token'){
 if(via==='identity')await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('device',$1,$2)",[device,id]);
 else await db.query("INSERT INTO refresh_tokens(account_id,device_id,token_hash,expires_at,revoked_at) VALUES($1,$2,$3,$4,$5)",[id,device,Buffer.from(randomUUID()),new Date(defaultAt+weekMs),via==='revoked'?new Date(defaultAt):null]);
}
function fixture(opts={}){
 let at=opts.at??defaultAt;const sessions={byAccount:new Map()},trust=opts.trust??{inputs:async()=>({band:'18+',accountCreatedMs:at-100*86400000,playSeconds:8000})};
 const rep=createRepBoards({db,tables,now:()=>at,sessions,trust,...opts});
 return {rep,sessions,now:()=>at,advance:ms=>at+=ms};
}
async function visit(voter,target,at=defaultAt){
 await db.query(`INSERT INTO game.home_presence(account_id,owner_id,expires_at) VALUES($1,$2,$3)
  ON CONFLICT(account_id) DO UPDATE SET owner_id=EXCLUDED.owner_id,expires_at=EXCLUDED.expires_at`,[voter,target,new Date(at+60000)]);
}
async function recordVisit(voter,target,at=defaultAt){await db.query('INSERT INTO v2_rep_visit(week_key,visitor_id,owner_id,first_at) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[weekKey(at),voter,target,new Date(at)]);}
const intent=target=>({target,reqId:randomUUID()});
const rejects=(promise,code)=>assert.rejects(promise,e=>e.code===code,code);
async function task(id,{job='giao_hang',quality=1,valid=true,flags=[],status='done',at=defaultAt}={}){
 const tid=randomUUID();await db.query(`INSERT INTO v2_jobs4_task(id,account_id,task_id,job_id,rank,seed,task,status,quality,valid,flags,finished_at,expires_at,min_duration_s)
 VALUES($1,$2,$3,$4,'hoc_viec','rep-test','{}',$5,$6,$7,$8,$9,$10,240)`,[tid,id,'j4:'+tid,job,status,quality,valid,JSON.stringify(flags),new Date(at),new Date(at+weekMs)]);
 return tid;
}
function appFor(database=db){
 const services=new Map([['auth',{verifyAccess:async token=>({sub:token})}],['quest3Authority',{context:async()=>({canPlay:true,dailyLimitReached:false})}],['trust',{inputs:async()=>({band:'18+',accountCreatedMs:0,playSeconds:10000})}]]),timerCalls=[],stops=[];
 const http=createRouter();
 const app={db:database,config:{v2:{enabled:true}},http,has:n=>services.has(n),get:n=>services.get(n),provide:(n,v)=>services.set(n,v),onStop:fn=>stops.push(fn),
 timers:{every:(ms,name,fn)=>{const timer={ms,name,fn,cancelled:false};timerCalls.push(timer);return ()=>{timer.cancelled=true;};}},log:{warn(){}}};
 async function request(method,path,id,body){let result;const [pathname,query='']=path.split('?');const req={method,path:pathname,query,headers:id?{authorization:'Bearer '+id}:{},body:async()=>Buffer.from(JSON.stringify(body??{}))};
 const response={sent:false,send(status,headers,data){this.sent=true;result={status,body:JSON.parse(data||'null')};}};
 await http.handle(req,response);return result;}
 return {app,services,timerCalls,stops,request};
}
test('G17a migration 229 applies once with checksummed feature tables, RLS and cascade FKs',async()=>{
 assert.ok(firstMigration.applied.includes('229_rep_boards.sql'));assert.deepEqual((await migrate(db)).applied,[]);
 const source=fs.readFileSync(new URL('../src/db/migrations/229_rep_boards.sql',import.meta.url),'utf8');
 assert.equal((await db.one('SELECT checksum FROM schema_migrations WHERE version=229')).checksum,createHash('sha256').update(source.replaceAll('\r\n','\n')).digest('hex'));
 const tables=(await db.query("SELECT relname,relrowsecurity FROM pg_class WHERE relname LIKE 'v2_rep_%' AND relkind='r'")).rows;
 assert.equal(tables.length,4);assert.ok(tables.every(t=>t.relrowsecurity));
 assert.equal((await db.one("SELECT count(*)::int n FROM pg_constraint WHERE contype='f' AND conrelid IN ('v2_rep_vote'::regclass,'v2_rep_rank'::regclass,'v2_rep_visit'::regclass) AND confdeltype<>'c'")).n,0);
 await assert.rejects(db.query("INSERT INTO v2_rep_rank(board,scope_key,subject,account_id,rank,value) VALUES('wealth','all','x',gen_random_uuid(),1,0)"));
});
test('G17a job snapshot equals G0 full history; flagged, invalid and unfinished shifts excluded',async()=>{
 const a=await account({name:'Tho Nam'}),b=await account(),f=fixture(),rng=seededRandom(229);
 for(let i=0;i<110;i++)await task(a,{quality:(800+Math.floor(rng()*451))/1000,valid:i%7!==0,flags:i%9===0?['reaction']:[],at:defaultAt+i*1000});
 for(let i=0;i<19;i++)await task(b);
 await task(a,{quality:1.25,status:'accepted',at:defaultAt+200000});
 // A malformed JSON flag must be handed to G0, which excludes it.
 await task(a,{quality:1.25,flags:{suspicious:true},at:defaultAt+201000});
 const shifts=(await db.query("SELECT valid,quality,flags FROM v2_jobs4_task WHERE account_id=$1 AND job_id='giao_hang' AND status='done' ORDER BY finished_at,id",[a])).rows.map(row=>({...row,quality:Number(row.quality)}));
 const expected=jobBoardScore(shifts);await f.rep.refresh();
 const board=await f.rep.board(a,{board:'job_skill',job:'giao_hang',scope:'all'});
 assert.deepEqual(board.me.detail,expected);assert.equal(board.me.value,expected.meanQuality);assert.equal(board.me.name,'Tho Nam');
 const partial=await f.rep.board(b,{board:'job_skill',job:'giao_hang'});
 assert.deepEqual(partial.me,{unranked:true,need:20,have:19});
 const row=await db.one("SELECT value,detail FROM v2_rep_rank WHERE board='job_skill' AND scope_key='job:giao_hang' AND subject=$1",[a]);
 assert.equal(Number(row.value),Number(expected.meanQuality.toFixed(4)));assert.deepEqual(row.detail,expected);
 const list=await f.rep.board(a);assert.equal(list.jobs.length,tables.jobs.rows.filter(r=>!r.seaGated).length);assert.equal(list.jobs.length,20);
 await rejects(f.rep.board(a,{board:'job_skill',job:'ngu_dan_bien'}),'invalid_scope');
});
test('G17a top 100 keeps a pinned own rank outside top; competition ties and display club names',async()=>{
 const ids=[];for(let i=0;i<103;i++)ids.push(await account());
 const enabled=fixture({sources:{collector:async()=>ids.map((accountId,i)=>({accountId,confirmedPct:100-i*.1,rareItems:0}))}});
 await enabled.rep.refresh();
 const board=await enabled.rep.board(ids.at(-1),{board:'collector',scope:'all'});assert.equal(board.rows.length,100);assert.equal(board.me.rank,103);
 const club=randomUUID();await db.query("INSERT INTO game.clubs(id,name,badge) VALUES($1,'Ban Pho','{}')",[club]);await db.query("INSERT INTO game.club_members(account_id,club_id,role) VALUES($1,$2,'leader')",[ids[0],club]);
 assert.equal((await enabled.rep.board(ids[0],{board:'collector'})).me.club,'Ban Pho');
 await db.query('UPDATE game.clubs SET dissolved_at=$2 WHERE id=$1',[club,new Date(defaultAt)]);assert.equal((await enabled.rep.board(ids[0],{board:'collector'})).me.club,null);
});
test('G17a self, trust zero, unknown devices, unvisited and same-device votes fail closed',async()=>{
 const voter=await account(),target=await account(),f=fixture();
 await rejects(f.rep.vote(voter,intent(voter)),'self_vote');
 f.sessions.byAccount.set(voter,{trust:{level:0}});await rejects(f.rep.vote(voter,intent(target)),'trust_required');f.sessions.byAccount.clear();
 await rejects(f.rep.vote(voter,intent(target)),'not_visited');
 const unknown=await account({device:null});await visit(unknown,target);await rejects(f.rep.vote(unknown,intent(target)),'device_unknown');
 for(const via of ['token','identity','revoked']){
  const device='rep-shared-'+randomUUID(),a=await account({device,via}),b=await account({device,via:'token'});await visit(a,b);await rejects(f.rep.vote(a,intent(b)),'same_device');
 }
 const missing=fixture({trust:null});await visit(voter,target);await rejects(missing.rep.vote(voter,intent(target)),'trust_required');
 const broken=fixture({trust:{inputs(){throw Error('offline');}}});await rejects(broken.rep.vote(voter,intent(target)),'trust_required');
});
test('G17a shared voter devices cannot give the same house two counted votes',async()=>{
 const device=randomUUID(),a=await account({device}),b=await account({device}),t=await account(),f=fixture();
 await visit(a,t);await visit(b,t);await f.rep.vote(a,intent(t));await rejects(f.rep.vote(b,intent(t)),'same_device');
 // Also catch a device linked after the original receipt, not just its hashed snapshot.
 const c=await account(),d=await account(),target=await account();await visit(c,target);await f.rep.vote(c,intent(target));
 const added=randomUUID();await addDevice(c,added);await addDevice(d,added);await visit(d,target);await rejects(f.rep.vote(d,intent(target)),'same_device');
 const a2=await account({device}),other=await account();await visit(a2,other);assert.equal((await f.rep.vote(a2,intent(other))).ok,true);
});
test('G17a three/week, duplicate target, hashed storage, revision and idempotent replay',async()=>{
 const a=await account(),targets=await Promise.all(Array.from({length:4},()=>account())),f=fixture(),body=intent(targets[0]);
 for(const target of targets)await recordVisit(a,target);
 const first=await f.rep.vote(a,body),stored=await db.one('SELECT voter_devices FROM v2_rep_vote WHERE id=$1',[first.id]);
 assert.ok(stored.voter_devices.length>0);assert.ok(stored.voter_devices.every(x=>/^[a-f0-9]{64}$/.test(x)));
 assert.deepEqual(await f.rep.vote(a.toUpperCase(),{target:body.target.toUpperCase(),reqId:body.reqId.toUpperCase()}),{...first,replay:true});await rejects(f.rep.vote(a,{...body,target:targets[1]}),'idempotency_conflict');
 await rejects(f.rep.vote(a,intent(targets[0])),'already_voted');
 for(const target of targets.slice(1,3))await f.rep.vote(a,intent(target));
 await rejects(f.rep.vote(a,intent(targets[3])),'limit_reached');
 const state=await f.rep.votes(a);assert.equal(state.remaining,0);assert.equal(state.limit,BOARDS.find(r=>r.id==='nice_home').voterLimit);assert.equal(state.voted.length,3);
 await f.rep.refresh();const board=await f.rep.board(targets[0],{board:'nice_home',scope:'current'});assert.equal(board.me.value,1);assert.equal(board.me.reason,'self_vote');
 const replayNextWeek=body;f.advance(weekMs);assert.deepEqual(await f.rep.vote(a,replayNextWeek),{...first,replay:true});
});
test('G17a eight concurrent requests from one voter create exactly three counted votes',async()=>{
 const a=await account(),targets=[];for(let i=0;i<8;i++){const t=await account();targets.push(t);await recordVisit(a,t);}
 const f=fixture(),results=await Promise.allSettled(targets.map(t=>f.rep.vote(a,intent(t))));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,3);assert.ok(results.filter(r=>r.status==='rejected').every(r=>r.reason.code==='limit_reached'));
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_rep_vote WHERE voter_id=$1 AND counted',[a])).n,3);
});
test('G17a concurrent accounts sharing a device create one vote for a target',async()=>{
 const device=randomUUID(),a=await account({device}),b=await account({device}),target=await account(),f=fixture();await visit(a,target);await visit(b,target);
 const results=await Promise.allSettled([f.rep.vote(a,intent(target)),f.rep.vote(b,intent(target))]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.find(r=>r.status==='rejected').reason.code,'same_device');
});
test('G17a sampled visit survives presence deletion this and next VN week only',async()=>{
 const a=await account(),b=await account(),f=fixture();await visit(a,b);await f.rep.sampleVisits();
 const before=await db.one('SELECT first_at FROM v2_rep_visit WHERE visitor_id=$1 AND owner_id=$2',[a,b]);assert.ok(before);
 await f.rep.sampleVisits();assert.deepEqual(await db.one('SELECT first_at FROM v2_rep_visit WHERE visitor_id=$1 AND owner_id=$2',[a,b]),before);
 await db.query('DELETE FROM game.home_presence WHERE account_id=$1',[a]);
 assert.equal((await f.rep.votes(a)).visited.find(r=>r.target===b).canVote,true);await f.rep.vote(a,intent(b));
 f.advance(weekMs);assert.equal((await f.rep.votes(a)).visited.find(r=>r.target===b).canVote,true);await f.rep.vote(a,intent(b));
 f.advance(weekMs);await rejects(f.rep.vote(a,intent(b)),'not_visited');assert.equal((await f.rep.votes(a)).visited.length,0);
});
test('G17a VN Sunday 16:59:59 to 17:00:00 UTC starts a fresh Monday vote week',async()=>{
 const a=await account(),b=await account(),f=fixture({at:Date.parse('2026-11-08T16:59:59Z')});await visit(a,b,f.now());
 const first=await f.rep.vote(a,intent(b));assert.equal(first.weekKey,'2026-11-02');f.advance(1000);
 const next=await f.rep.vote(a,intent(b));assert.equal(next.weekKey,'2026-11-09');assert.equal((await f.rep.votes(a)).weekEndMs,Date.parse('2026-11-15T17:00:00Z'));
});
test('G17a null sources are unavailable; fake server sources obey G0 shop counts and collector ranks',async()=>{
 const a=await account(),b=await account(),c=await account(),f=fixture();await f.rep.refresh();
 for(const board of ['busy_shop','collector'])assert.equal((await f.rep.board(a,{board})).available,false);
 const week=weekKey(defaultAt),visits=[{id:'npc',kind:'npc',quality:1,weekKey:week},...Array.from({length:5},(_,i)=>({id:'player'+i,kind:'player',quality:1,weekKey:week,customerId:c,ownerId:a,trust:1,sameDevice:false})),
 {id:'low',kind:'player',quality:1,weekKey:week,customerId:b,ownerId:a,trust:0,sameDevice:false},{id:'self',kind:'player',quality:1,weekKey:week,customerId:a,ownerId:a,trust:2,sameDevice:false},
 {id:'device',kind:'player',quality:1,weekKey:week,customerId:b,ownerId:a,trust:2,sameDevice:true}];
 const sources={shopVisits:async(q,{weekKey})=>[{shopId:'shop_a',ownerId:a,visits},{shopId:'shop_b',ownerId:b,visits:[{id:'npc2',kind:'npc',quality:1,weekKey}]}],collector:async q=>[{accountId:a,confirmedPct:81,rareItems:1},{accountId:b,confirmedPct:81,rareItems:2},{accountId:c,confirmedPct:20,rareItems:5}]};
 const live=fixture({sources});await live.rep.refresh();
 const shops=await live.rep.board(a,{board:'busy_shop'});assert.equal(shops.rows[0].subject,'shop_a');assert.equal(shops.rows[0].detail.customers,3);assert.equal(shops.rows[0].detail.players,2);
 const collected=await live.rep.board(a,{board:'collector'});assert.deepEqual(collected.rows.map(r=>r.subject),[b,a,c]);assert.equal(collected.me.rank,2);
 const prior=await live.rep.board(a,{board:'busy_shop',scope:'previous'});assert.equal(prior.rows.find(r=>r.subject==='shop_a').detail.customers,0);
});
test('G17a bus emits once after durable commit and emit failure cannot undo a vote',async()=>{
 const a=await account(),b=await account(),events=[],bus=createV2Bus(),f=fixture({bus:{emit:async(kind,payload)=>{
  assert.ok(await db.one('SELECT id FROM v2_rep_vote WHERE voter_id=$1 AND target_id=$2',[a,b]));assert.equal(validateBusEvent(kind,payload),true);events.push(payload);return bus.emit(kind,payload);
 }}});await visit(a,b);const body=intent(b);await f.rep.vote(a,body);await f.rep.vote(a,body);assert.equal(events.length,1);
 const revision=await db.one("SELECT revision FROM v2_rep_refresh WHERE board='nice_home' AND scope_key=$1",['week:'+weekKey(defaultAt)]);assert.equal(Number(revision.revision),events[0].revision);
 const c=await account(),throwing=fixture({bus:{emit(){throw Error('delivery_failed');}}});await visit(c,b);const result=await throwing.rep.vote(c,intent(b));assert.ok(await db.one('SELECT id FROM v2_rep_vote WHERE id=$1',[result.id]));
});
test('G17a GET votes lists a zero-vote visited house, names, canVote, and strict API gate',async()=>{
 const a=await account({name:'Nguoi Ghe'}),b=await account({name:'Nha Moi'});await visit(a,b);
 const h=appFor();await register(h.app,{now:()=>defaultAt});
 const response=await h.request('GET','/v1/rep/votes',a);assert.equal(response.status,200);assert.ok(response.body.visited.some(r=>r.target===b&&r.name==='Nha Moi'&&r.canVote));
 assert.equal((await h.request('GET','/v1/rep',null)).status,401);
 assert.equal((await h.request('GET','/v1/rep?extra=1',a)).status,400);
 assert.equal((await h.request('GET','/v1/rep/board?board=nice_home&scope=all',a)).status,400);
 assert.equal((await h.request('GET','/v1/rep/board?board=collector&board=nice_home',a)).status,400);
 assert.equal((await h.request('POST','/v1/rep/vote',a,{target:b,reqId:randomUUID(),extra:true})).status,400);
 assert.equal((await h.request('POST','/v1/rep/vote?extra=1',a,intent(b))).status,400);
 assert.equal((await h.request('POST','/v1/rep/vote',a,{target:b,reqId:'bad'})).status,400);
 assert.equal((await h.request('POST','/v1/rep/vote',a,intent(b))).status,200);
 assert.ok((await h.request('GET','/v1/rep',a)).body.boards.every(r=>r.id!=='strongest_club'));
 const child=await account();await db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1",[child]);assert.equal((await h.request('GET','/v1/rep',child)).status,403);
 h.services.set('quest3Authority',{context:async()=>({canPlay:true,dailyLimitReached:true})});assert.equal((await h.request('GET','/v1/rep',a)).status,403);
 h.services.delete('quest3Authority');assert.equal((await h.request('GET','/v1/rep',a)).status,403);
 for(const stop of h.stops)stop();assert.ok(h.timerCalls.every(t=>t.cancelled));
});
test('G17a all reputation queries omit financial tables and columns',async()=>{
 const queries=[];const wrap=q=>Object.fromEntries(['one','query','exec'].map(method=>[method,(sql,...params)=>{queries.push(sql);assert.doesNotMatch(sql,/money|wallet|price|balance|vnd/i);return q[method](sql,...params);} ]));
 const spy={...wrap(db),tx:fn=>db.tx(q=>fn(wrap(q)))},a=await account(),b=await account();await visit(a,b);
 const f=fixture({db:spy});await f.rep.refresh();await f.rep.sampleVisits();await f.rep.board(a,{board:'nice_home'});await f.rep.votes(a);await f.rep.vote(a,intent(b));assert.ok(queries.length>30);
});
test('G17a invalidated receipt frees a weekly slot but retains the unique target intent',async()=>{
 const a=await account(),b=await account(),c=await account(),f=fixture();await recordVisit(a,b);await recordVisit(a,c);
 const first=await f.rep.vote(a,intent(b));await db.query('UPDATE v2_rep_vote SET counted=false WHERE id=$1',[first.id]);
 const votes=await f.rep.votes(a);assert.equal(votes.remaining,BOARDS.find(r=>r.id==='nice_home').voterLimit);
 assert.equal(votes.visited.find(r=>r.target===b).reason,'already_voted');assert.equal(votes.visited.find(r=>r.target===b).canVote,false);
 await rejects(f.rep.vote(a,intent(b)),'already_voted');assert.equal((await f.rep.vote(a,intent(c))).ok,true);
});
test('G17a snapshot replacement rolls back rank deletion and revision on invalid source rows',async()=>{
 const a=await account(),b=await account();let duplicate=false;
 const rows=[{accountId:a,confirmedPct:50,rareItems:2},{accountId:b,confirmedPct:20,rareItems:0}];
 const f=fixture({sources:{collector:async()=>duplicate?[rows[0],rows[0]]:rows}});
 await f.rep.refresh();const before=await f.rep.board(a,{board:'collector'});duplicate=true;
 await assert.rejects(f.rep.refresh(),e=>e.code==='23505');const after=await f.rep.board(a,{board:'collector'});assert.deepEqual(after,before);
});
test('G17a sampled presence excludes expired and self visits; visited list is newest twenty',async()=>{
 const a=await account(),expired=await account(),f=fixture();await visit(a,expired,defaultAt-120000);await f.rep.sampleVisits();
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_rep_visit WHERE visitor_id=$1',[a])).n,0);
 await visit(a,a);await f.rep.sampleVisits();assert.equal((await db.one('SELECT count(*)::int n FROM v2_rep_visit WHERE visitor_id=$1',[a])).n,0);
 await db.query('DELETE FROM game.home_presence WHERE account_id=$1',[a]);const targets=[];
 for(let i=0;i<22;i++){const target=await account();targets.push(target);await recordVisit(a,target,defaultAt+i*1000);}
 const view=await f.rep.votes(a);assert.equal(view.visited.length,20);assert.equal(view.visited[0].target,targets[21]);assert.equal(view.visited.at(-1).target,targets[2]);
});
test('G17a migration game search_path forces server-only RLS; account deletion cascades all owned rows',async()=>{
 const gameDb=await createDb({driver:'pglite',pgliteDir:'memory'});
 try {
  await gameDb.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');gameDb.schema='game';
  await migrate(gameDb);assert.deepEqual((await migrate(gameDb)).applied,[]);
  const security=(await gameDb.query("SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='game' AND c.relname IN ('v2_rep_vote','v2_rep_rank','v2_rep_visit','v2_rep_refresh')")).rows;
  assert.equal(security.length,4);assert.ok(security.every(r=>r.relrowsecurity&&r.relforcerowsecurity));
  const policies=(await gameDb.query("SELECT tablename,policyname,roles FROM pg_policies WHERE schemaname='game' AND tablename LIKE 'v2_rep_%'")).rows;
  assert.equal(policies.length,4);assert.ok(policies.every(p=>p.policyname==='server_only'&&p.roles.includes('hp_game')));
  const a=(await gameDb.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,b=(await gameDb.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await gameDb.query("INSERT INTO v2_rep_vote(week_key,voter_id,target_id,voter_devices,request_id) VALUES('2026-11-02',$1,$2,ARRAY[$3],$4)",[a,b,'a'.repeat(64),randomUUID()]);
  await gameDb.query("INSERT INTO v2_rep_visit(week_key,visitor_id,owner_id,first_at) VALUES('2026-11-02',$1,$2,now())",[a,b]);
  await gameDb.query("INSERT INTO v2_rep_rank(board,scope_key,subject,account_id,rank,value) VALUES('nice_home','week:2026-11-02',$1,$2,1,1)",[b,b]);
  await gameDb.query('DELETE FROM accounts WHERE id=$1',[b]);
  for(const table of ['v2_rep_vote','v2_rep_visit','v2_rep_rank'])assert.equal((await gameDb.one(`SELECT count(*)::int n FROM ${table}`)).n,0);
 }finally{await gameDb.close();}
});
test('G17a vote and rank FK locks use stable account order without a vote snapshot scope lock',async()=>{
 const calls=[];const wrap=q=>({...q,query:(sql,params)=>{calls.push({sql,params});return q.query(sql,params);}});
 const spy={...db,tx:fn=>db.tx(q=>fn(wrap(q)))},a=await account(),b=await account(),f=fixture({db:spy});await visit(a,b);
 await f.rep.vote(a,intent(b));
 const rows=calls.findIndex(c=>/accounts.*FOR UPDATE/.test(c.sql)),target=calls.findIndex(c=>c.params?.[0]==='v2.rep.vote:'+b+':'+weekKey(defaultAt));
 assert.ok(rows>=0&&target>rows);assert.deepEqual(calls[rows].params[0],[a,b].sort());assert.match(calls[rows].sql,/ORDER BY id FOR UPDATE/);
 assert.ok(!calls.some(c=>typeof c.params?.[0]==='string'&&c.params[0].startsWith('v2.rep.snapshot:')));
 calls.length=0;
 const ranking=fixture({db:spy,sources:{collector:async()=>[{accountId:b,confirmedPct:90,rareItems:0},{accountId:a,confirmedPct:20,rareItems:0}]}});
 await ranking.rep.refresh();
 const firstInsert=calls.findIndex(c=>/INSERT INTO v2_rep_rank/.test(c.sql)&&c.params?.[0]==='collector');
 const fkLock=calls.findIndex(c=>/accounts.*FOR KEY SHARE/.test(c.sql)&&new Set(c.params?.[0]??[]).size===2);
 assert.ok(fkLock>=0&&fkLock<firstInsert);assert.match(calls[fkLock].sql,/ORDER BY id FOR KEY SHARE/);
 assert.deepEqual(new Set(calls[fkLock].params[0]),new Set([a,b]));
 assert.equal((await ranking.rep.board(a,{board:'collector'})).me.rank,2);
});
