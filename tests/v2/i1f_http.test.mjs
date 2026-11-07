import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {register as registerJobs4} from '../../server/src/api/jobs4.js';
import {createRouter} from '../../server/src/http/router.js';
import {createTransportServer} from '../../server/src/game/jobs4/transport.js';
import {ledger} from '../../server/src/game/quest3_store.js';
import {createI1Content,createI1ClientPorts} from '../../js/v2/integration/ports.js';
import {createI1ClientJobs} from '../../js/v2/integration/jobs.js';
import {createI1Solo} from '../../js/v2/integration/solo.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {portJobContext} from '../../js/shared/v2/jobs/port/index.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {realMsUntilGameHour} from '../../js/shared/v2/clock.js';
import {fixture,recording} from './helpers/g5g_fixture.mjs';
import {inputs as portLog} from './g3h_acceptance.test.mjs';
import {solution as foodLog} from './g4f_fixtures.test.mjs';
import {serviceLog} from './g6f_contract.test.mjs';

// Real socket HTTP, router, api/jobs4, DB and factories. I1b is deliberately
// absent: this verifies I1f's client transport against the production API.
test('I1f real HTTP runner and shared solo authority settle one honest task per family with equal wages/XP',async t=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
  let at=Date.parse('2026-11-07T00:00:00Z');at=Math.ceil(at+realMsUntilGameHour(at,8));const epoch=at;
  const now=()=>at,g5=fixture(),W=jobWeather({kind:'showers'}),wire=[];
  const read=async path=>path==='content/v2/jobs_transport.json'?g5.table:JSON.parse(await fs.readFile(new URL('../../'+path,import.meta.url),'utf8'));
  const cache=createI1Content({fetch:async url=>new Response(await fs.readFile(new URL(url)))}),content=await cache.preflight();
  const registry=createV2Registry();registry.init({v2:{buildFlag:true}});
  const game={v2:{buildFlag:true},tier:1,dayNight:{mode:'pho'},pState:{pos:{x:0,z:0}},net:null};
  const solo=await createI1Solo({game,registry,tables:content.tables,now,storage:null,eventTarget:new EventTarget()});t.after(()=>solo.dispose());
  const soloClient=await createI1ClientJobs(game,{solo,registry,now,content,loadJson:read,weatherOf:()=>W,
    transportPorts:{...g5.ports,observe:()=>g5.ctx.initialObservation},context:()=>({...g5.ctx,weather:W,accountCreatedAt:epoch-96*3600000})});t.after(()=>soloClient.dispose());
  const account=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(epoch-96*3600000)])).id;
  await db.tx(q=>ledger(q,account,'fixture:'+account,'fixture',150000));
  const router=createRouter(),ctx=portJobContext(soloClient.tables,{...g5.ctx,weather:W,canPlay:true,age:'18+',accountCreatedAt:epoch-96*3600000,playedMinutesToday:0});
  const session={entity:{x:0,z:0},channel:1};
  const services=new Map([['quest3Authority',{context:()=>ctx}],['auth',{verifyAccess:async token=>token==='fixture'?{sub:account}:null}],['social',{sessionOf:()=>session}],['playtime',{usedTodayS:()=>0}]]);
  const app={db,http:router,nowMs:now,has:n=>services.has(n),get:n=>services.get(n),provide:(n,v)=>services.set(n,v)};
  const transport=createTransportServer({tables:soloClient.tables,fleetTables:soloClient.tables,transportTable:g5.table,...g5.ports,weatherOf:()=>W});
  const policies={...transport.policies};
  for(const p of soloClient.plugins)if(p.group==='food')policies[p.id]={offerContext:()=>({weather:W.kind})};
  await registerJobs4(app,{enabled:true,tables:soloClient.tables,plugins:soloClient.plugins,policies});
  const server=http.createServer(async(req,res)=>{
    const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks),url=new URL(req.url,'http://qa');
    wire.push({method:req.method,path:url.pathname,body:body.length?JSON.parse(body):null});
    const out={sent:false,aborted:false,send(code,headers,data){this.sent=true;res.writeHead(code,headers);res.end(data);}};
    await router.handle({method:req.method,path:url.pathname,query:url.search.slice(1),headers:req.headers,body:async()=>body},out);
  });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  const remoteGame={net:{online:true,economyAccountId:()=>account,ageBandOf:()=> '18+'},tier:1,dayNight:{mode:'pho'},pState:{pos:{x:0,z:0}}};
  const ports=createI1ClientPorts(remoteGame,{config:{http:base},session:{account:{id:account},accessToken:async()=> 'fixture'}});t.after(()=>ports.dispose());
  const client=await createI1ClientJobs(remoteGame,{ports,now,content,loadJson:read,transportPorts:g5.ports});t.after(()=>client.dispose());
  assert.equal(client.engine,null);assert.equal(client.store,undefined);
  // Reconstruct identical seed/task fixtures on solo without altering any
  // scorer, persisted offer, rank or settlement formula.
  // G2 samples once for each open plugin even when makeTask refuses its ctx.
  // Unknown/refused families do not affect the four selected tasks' seeds.
  let seeds=[],index=0,round=0;
  const seededGame={...game,v2:{buildFlag:true},net:null};
  const reg=createV2Registry();reg.init({v2:{buildFlag:true}});
  const exactSolo=await createI1Solo({game:seededGame,registry:reg,tables:content.tables,now,storage:null,eventTarget:new EventTarget()});t.after(()=>exactSolo.dispose());
  const exact=await createI1ClientJobs(seededGame,{solo:exactSolo,registry:reg,now,content,loadJson:read,weatherOf:()=>W,rng:()=>seeds[index++]/2**32,
    transportPorts:{...g5.ports,observe:()=>g5.ctx.initialObservation},context:()=>({...ctx,position:ctx.position})});t.after(()=>exact.dispose());
  for(const [id,log]of [['hoa_tieu',portLog],['banh_mi_que',foodLog],['xe_om',recording],['nghe_si',serviceLog]]){
    // Each shift starts at the same open game hour on a new VN day. Offers
    // from the previous shift expire honestly; no stored row is rewritten.
    at=epoch+round++*86400000;at=Math.ceil(at+realMsUntilGameHour(at,8));
    const remoteOffers=(await client.transport.offers()).jobs;
    seeds=remoteOffers.filter(o=>!['shift_closed','sea_closed','plugin_unavailable'].includes(o.reason)).map(o=>o.seed??1);index=0;
    const soloOffers=(await exact.transport.offers()).jobs;
    const offer=remoteOffers.find(o=>o.jobId===id),own=soloOffers.find(o=>o.jobId===id);assert.equal(offer.available,true,JSON.stringify(offer));
    assert.deepEqual(own.task,offer.task,id+' task seed parity');
    let elapsed=0;const remoteRunner=client.runner(id,{clock:{nowMs:()=>elapsed}}),localRunner=exact.runner(id,{clock:{nowMs:()=>elapsed}});
    await remoteRunner.start(offer);await localRunner.start(own);
    const accepted=at,events=log(offer.task);
    for(const event of events){elapsed=event.atMs;at=accepted+Math.ceil(elapsed);assert.equal(remoteRunner.record(event),true);assert.equal(localRunner.record(event),true);}
    elapsed=Math.max(elapsed+1,offer.minDurationS*1000+1);at=accepted+Math.ceil(elapsed);
    if(id==='xe_om'){ctx.position=events.findLast(e=>e.kind==='tel').payload;Object.assign(session.entity,ctx.position);}
    const paid=await remoteRunner.finish(),local=await localRunner.finish();
    assert.equal(paid.valid,true,JSON.stringify(paid));assert.ok(paid.money>0);assert.ok(paid.jobXp>0);
    for(const key of ['money','jobXp','quality','verifiedMinutes'])assert.equal(local[key],paid[key],id+' '+key);
    assert.equal((await client.transport.finish({taskId:offer.taskId,reqId:5,events})).replay,true);
    remoteRunner.dispose();localRunner.dispose();
  }
  const finishes=wire.filter(r=>r.path==='/v1/jobs4/finish');assert.equal(finishes.length,8);
  for(const row of finishes)assert.deepEqual(Object.keys(row.body).sort(),['events','reqId','taskId']);
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'",[account])).n,4);
  assert.equal(exactSolo.store.get('v2.jobs4.pendingWallet'),0);
});
