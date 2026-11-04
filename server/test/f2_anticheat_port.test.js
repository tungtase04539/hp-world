import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db/db.js';
import { migrate, listMigrations } from '../src/db/migrate.js';
import { createBus, createServices } from '../src/app.js';
import { createMetrics } from '../src/metrics.js';
import { nullLogger } from '../src/log.js';
import { createRouter } from '../src/http/router.js';
import { register as homes } from '../src/api/homes.js';
import { register as interiors } from '../src/api/interiors.js';
import { register as life2 } from '../src/api/life2.js';
import { GEAR } from '../../js/shared/life2.js';
import { createWeatherSchedule } from '../../js/weather.js';
import { kiteSkyOk } from '../../js/shared/kite.js';
import { NetemQueue } from '../bots/lib/netem.mjs';
import { interiorPlaces } from '../../js/shared/interior.js';
const source = new URL('../src/game/anticheat.js', import.meta.url);
const tables = ['events','features','traces','trace_queue','storage_deletions'];
const kinds = ['anticheat_backlog','anticheat_db_quota','anticheat_storage_quota'];
const observations = [];

test('F2: collector factory and reserved alert exports exist', async () => {
  const mod = await import(source);
  assert.equal(typeof mod.register, 'function');
  assert.deepEqual(Object.keys(mod.ANTICHEAT_ALERT_KINDS).sort(), kinds);
  assert.ok(Object.isFrozen(mod.ANTICHEAT_ALERT_KINDS));
  for (const triple of Object.values(mod.ANTICHEAT_ALERT_KINDS)) {
    assert.equal(triple.length,3); assert.equal(triple[0],'warning');
  }
});
test('F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops', async () => {
  const bytes=fs.readFileSync(new URL('../src/alert-catalog.js',import.meta.url));
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'a5ec1a75be901c96bf88cba8a4008d1a303b0dde0f63bc1812af75258bb23aeb');
  const { ALERT_CATALOG, alertDefinition }=await import('../src/alert-catalog.js');
  for(const kind of kinds){assert.ok(!Object.hasOwn(ALERT_CATALOG,kind));assert.equal(alertDefinition(kind),ALERT_CATALOG.ops);}
});
test('F2: migration 209/210/211 is contiguous and fresh PGlite cascades evidence', async t => {
  assert.ok(fs.existsSync(new URL('../src/db/migrations/210_anticheat_log.sql',import.meta.url)));
  assert.deepEqual(listMigrations().filter(m=>m.version>=209&&m.version<=211).map(m=>m.version),[209,210,211]);
  const db=await createDb({driver:'pglite'});t.after(()=>db.close());await migrate(db);
  const id=(await db.one("INSERT INTO accounts(kind) VALUES('guest') RETURNING id")).id;
  await db.query("INSERT INTO anticheat_events(event_id,account_id,event_type,kind) VALUES(gen_random_uuid(),$1,'action','buy')",[id]);
  await db.query("INSERT INTO anticheat_features(account_id,session_key,started_at,ended_at,feature,score,category) VALUES($1,'f2',now(),now(),'{}',0,'normal')",[id]);
  await db.query("INSERT INTO anticheat_traces(storage_key,account_id,hour,bytes) VALUES('f2',$1,now(),3)",[id]);
  await db.query("INSERT INTO anticheat_trace_queue(storage_key,account_id,payload) VALUES('f2',$1,$2)",[id,Buffer.from('zip')]);
  await db.query('DELETE FROM accounts WHERE id=$1',[id]);
  for(const table of tables.slice(0,4))assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_'+table)).n,0,table);
  assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_storage_deletions')).n,1,'anonymous remote-delete outbox survives');
});

test('F2: empty env defaults OFF; HELLO READY STATE HTTP keep zero evidence and zero account RAM', async t => {
  assert.equal(loadConfig({env:{},envFile:null}).anticheat.enabled,false);
  // Test-only closure inspection; production exports and execution are unchanged.
  const code=fs.readFileSync(source,'utf8').replace("'../api/private_storage.js'",JSON.stringify(new URL('../src/api/private_storage.js',import.meta.url).href))
    .replace("app.provide('anticheat', service);","service.f2Ram = () => [states.size,samples.size,events.length,traceJobs.length,httpSessions.size,erased.size]; app.provide('anticheat', service);");
  const inspected=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  const { startServer, FEATURES }=await import('../src/main.js');
  const { Writer,encodeHello,encodeReady,encodeState }=await import('../../js/shared/codec.js');
  const { S2C }=await import('../../js/shared/protocol.js');
  const config=loadConfig({env:{},envFile:null,overrides:{NODE_ENV:'test',PGLITE_DIR:'memory',LOG_LEVEL:'silent',GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1'}});
  const app=await startServer({config,log:nullLogger,ports:{game:0,admin:0},features:FEATURES.map(([name,mod])=>[name,name==='game/anticheat'?inspected:mod])});
  t.after(()=>app.stop('f2'));
  const id=(await app.db.one("INSERT INTO accounts(kind,age_band) VALUES('guest','18+') RETURNING id")).id;
  await app.db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,'F2',1000,'F2')",[id]);
  const gw=app.get('gateway').handlers,w=new Writer(256);
  const c={id:1,ip:'127.0.0.1',origin:'',path:'/play',openedAt:Date.now(),data:null,send(b){if(b[0]===S2C.WELCOME)this.welcome=true;return 1;},cork(fn){fn();},bufferedAmount(){return 0;},close(code){gw.close(c,code);},terminate(){this.close(1006);}};
  gw.open(c);gw.message(c,encodeHello(w,{ticket:app.get('tickets').issue(id).ticket,tier:2}),true);
  for(let i=0;i<300&&!c.welcome;i++)await new Promise(r=>setTimeout(r,10));
  assert.ok(c.welcome);gw.message(c,encodeReady(w),true);
  const session=app.get('sessions').get(id);assert.equal(session.state,'active');
  for(let i=0;i<4;i++){await new Promise(r=>setTimeout(r,70));gw.message(c,encodeState(w,{seq:i,clientMs:Math.floor(performance.now())&65535,x:session.entity.x,z:session.entity.z,y:2,yaw:0,vx:0,vz:0,state:0,corrEpoch:session.corrEpoch,vehicleRef:0}),true);}
  app.replace('auth',{...app.get('auth'),verifyAccess:async()=>({sub:id})});
  let status;await app.http.handle({method:'POST',path:'/v1/homes/room',headers:{authorization:'Bearer f2-fixture'},body:async()=>Buffer.from('{"action":"leave"}')},{sent:false,send(code){status=code;this.sent=true;}});
  assert.equal(status,200);
  const svc=app.get('anticheat');await svc.flush({traces:true,scores:true});await svc.endSession(session);
  for(const table of tables)assert.equal((await app.db.one('SELECT count(*) AS n FROM anticheat_'+table)).n,0,table);
  assert.deepEqual(svc.f2Ram(),[0,0,0,0,0,0]);
});

function trace(period,jitter,delay=0){let seed=217;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);const net=new NetemQueue({delayMs:delay,jitterMs:jitter,loss:.02},random,()=>{});return Array.from({length:40},(_,i)=>({at:100000+i*period+(delay?net._delay():(random()*2-1)*jitter)}));}
function record(name,actions,out,input=actions){const gaps=input.slice(1).map((a,i)=>a.at-input[i].at),gapMean=gaps.reduce((a,b)=>a+b,0)/Math.max(1,gaps.length);observations.push({name,actions:actions.length,gapMean,inputCv:gapMean?Math.sqrt(gaps.reduce((n,g)=>n+(g-gapMean)**2,0)/gaps.length)/gapMean:0,cadenceCv:out.feature.cadenceCv,score:out.score,category:out.category});}
test('F2: poll-period defence and active bot cadence calibration', async () => {
  const {scoreSession}=await import(source);
  for(const period of [1000,1500])for(const jitter of [0,5,30]){
    const actions=trace(period,jitter),out=scoreSession({actions,startedAt:0,endedAt:1000000});
    record(`defence-${period}-jitter${jitter}`,actions,out);assert.equal(out.category,'normal');assert.equal(out.score,0);
  }
  for(const period of [1370,2000])for(const jitter of [0,5,10]){
    const actions=trace(period,jitter),out=scoreSession({actions,startedAt:0,endedAt:1000000});
    record(`active-${period}-jitter${jitter}`,actions,out);assert.equal(out.category,'bot');
  }
});

test('F2: real HOME 1000ms, Interior 1500ms and kite 3500ms passive polls never enter actions', async t => {
  const {register,scoreSession}=await import(source),db=await createDb({driver:'pglite'});await migrate(db);
  const metrics=createMetrics({processMetrics:false}),services=createServices(),sessions=new Map(),hooks=[];
  let clock=Date.now();t.mock.method(Date,'now',()=>clock);t.mock.method(performance,'now',()=>clock);
  const app={db,metrics,...services,config:{anticheat:{enabled:true},dayEpoch:0,dayLength:3600},log:nullLogger,bus:createBus(nullLogger),http:createRouter(),nowMs:()=>clock,timers:{every(){}},onStop:f=>hooks.push(f)};
  t.after(async()=>{for(const hook of hooks.reverse())await hook();metrics.stop();await db.close();});
  app.provide('auth',{verifyAccess:async sub=>({sub})});app.provide('sessions',{get:id=>sessions.get(id),byAccount:sessions});app.provide('social',{sessionOf:id=>sessions.get(id),blocked:()=>false});app.provide('quest3Authority',{context:async()=>({canPlay:true})});
  register(app);homes(app);interiors(app);life2(app);const svc=app.get('anticheat');
  async function call(id,path,body){let status;await app.http.handle({method:'POST',path,headers:{authorization:'Bearer '+id},body:async()=>Buffer.from(JSON.stringify(body))},{sent:false,send(c){this.sent=true;status=c;}});await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));await svc.flush();assert.equal(status,200);}
  for(const [name,period,url] of [['HOME',1000,'/v1/homes/room'],['Interior',1500,'/v1/interiors'],['Kite',3500,'/v1/life2']])for(const [model,jitter,delay] of [['perfect',0,0],['jitter5',5,0],['jitter30',30,0],['netem80_30',30,80]]){
    const id=crypto.randomUUID();await db.query("INSERT INTO accounts(id,kind,age_band) VALUES($1,'guest','18+')",[id]);await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,1000,$2)",[id,'F2'+observations.length]);
    const mall=interiorPlaces().find(p=>p.kind==='mall'),session={accountId:id,joinedAt:clock,state:'active',lastAcceptT:clock,entity:{x:mall.x,z:mall.z}};sessions.set(id,session);
    if(name==='Kite'){
      const weather=createWeatherSchedule({dayEpoch:0,dayLength:3600});
      while(!kiteSkyOk(weather.sample(clock))||!kiteSkyOk(weather.sample(clock+150000)))clock+=300000;
      Object.assign(session.entity,{x:-6,z:91,mode:0});
      await db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,1)',[id,GEAR.kites[0].id]);
    }else await call(id,url,{action:'join',...(name==='Interior'?{location:mall.id}:{})});
    const input=trace(period,jitter,delay),start=clock;
    for(const point of input){clock=start+period+point.at-100000;session.lastAcceptT=clock;await call(id,url,name==='Kite'?{action:'kite',item:'square',kiteId:GEAR.kites[0].id,line:20,requestId:crypto.randomUUID()}:{action:'poll'});}
    await svc.flush({scores:true});const row=await db.one('SELECT * FROM anticheat_features WHERE account_id=$1',[id]);
    if(name==='Kite'){assert.equal(row,null);assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_events WHERE account_id=$1',[id])).n,0);}else{assert.equal(row.feature.actionCount,1);assert.equal(row.category,'normal');}assert.equal((await db.one("SELECT count(*) AS n FROM anticheat_events WHERE account_id=$1 AND kind LIKE '%:poll'",[id])).n,0);
    record(`${name}-${model}`,[],row?{feature:row.feature,score:Number(row.score),category:row.category}:scoreSession({actions:[],startedAt:start,endedAt:clock}),input);
    Object.assign(observations.at(-1),{polls:input.length,totalVerifiedActions:row?.feature.actionCount||0});
  }
  if(process.env.F2_CALIBRATION_OUT)fs.writeFileSync(process.env.F2_CALIBRATION_OUT,JSON.stringify(observations,null,2));
});
