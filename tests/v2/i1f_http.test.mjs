import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {createRouter} from '../../server/src/http/router.js';
import {register} from '../../server/src/api/jobs4.js';
import {createTransportServer} from '../../server/src/game/jobs4/transport.js';
import {ledger} from '../../server/src/game/quest3_store.js';
import {createI1ClientJobs,prepareI1JobTables} from '../../js/v2/integration/jobs.js';
import {createI1ClientPorts} from '../../js/v2/integration/ports.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createLegacyBridge} from '../../js/v2/solo/migrate.js';
import {createRunner} from '../../js/jobs4/runner.js';
import {loadTables} from './harness.mjs';
import {fixture as transportFixture,recording} from './helpers/g5g_fixture.mjs';
import {inputs} from './g3h_acceptance.test.mjs';
import {solution} from './g4f_fixtures.test.mjs';
import {loadGameClock} from '../../js/game_time.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';

const epoch=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000*10/24);
const musician=t=>[...t.stimuli.map(b=>({atMs:b.targetAtMs,reactionMs:b.targetAtMs-b.scheduledMs,kind:'tap',payload:{beatId:b.id,lane:b.lane}})),
  {atMs:t.completion.targetAtMs,reactionMs:t.completion.targetAtMs-t.completion.scheduledMs,kind:'complete',payload:{}}];

// Real routes, router, TCP, PGlite, factories and wallet. The authenticated
// account/position and explicit road geometry are deterministic test inputs.
// Browser tests separately drive real G14 mounts; this test drives G2's runner.
test('I1f production HTTP and single solo engine settle all four families equally and replay once', {timeout:240000},async t=>{
  await loadGameClock('?v2=1');
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});
  try{
    await migrate(db);
    for(const [jobId,eventsFor] of [['hoa_tieu',inputs],['phu_bep',solution],['xe_om',recording],['nghe_si',musician]])await t.test(jobId,async()=>{
      let at=epoch,elapsed=0,seed=1,ctx,onlineJobs,offlineJobs,ports,server;
      const now=()=>at,f=transportFixture(),tables=loadTables(undefined,['economy','ranks','jobs','shops','foods','recipes','fleet','fleet_running','events','transit_geo','world_v2']);
      tables.running=tables.fleet_running;tables.jobs_transport=f.table;
      const content={json:async path=>JSON.parse(readFileSync(new URL('../../'+path,import.meta.url)))};
      const prepared=await prepareI1JobTables(tables,content),store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now});
      const bridge=createLegacyBridge({store,wallet,now,storage:{getItem:()=>null,setItem(){},removeItem(){}}});
      const game={net:{online:false},pState:{pos:{x:0,z:0}},tier:0,dayNight:{mode:'pho'}};
      const solo={store,wallet,bridge,current:()=>true};
      const identity={canPlay:true,age:'18+',accountCreatedAt:epoch-96*3600000,playedMinutesToday:0,jobIdleMs:0};
      offlineJobs=await createI1ClientJobs(game,{prepared,solo,now,clock:()=>elapsed,rng:()=>seed/2**32,
        context:()=>identity,observeTransport:()=>f.ctx.initialObservation,transportGeometry:f.ports});
      const account=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(identity.accountCreatedAt)])).id;
      await db.tx(q=>ledger(q,account,'fixture:'+account,'fixture',100000));
      const bundle=createTransportServer({tables:prepared.tables,fleetTables:tables,transportTable:f.table,...f.ports,
        weatherOf:()=>offlineJobs.context().weather});
      const policies={...bundle.policies,phu_bep:{offerContext:()=>({weather:offlineJobs.context().weather.kind??'clear'})},
        nghe_si:{offerContext:()=>({now:at,nowMs:at,weatherState:offlineJobs.context().weather.kind,soUnlocked:[]})}};
      const plugins=offlineJobs.plugins.map(p=>bundle.plugins.find(b=>b.id===p.id)??p),router=createRouter();
      const services=new Map([['auth',{verifyAccess:async token=>token==='fixture-access'?{sub:account}:null}],
        ['quest3Authority',{context:()=>ctx}],['social',{sessionOf:()=>({entity:{x:0,z:0},channel:1})}],['playtime',{usedTodayS:()=>0}]]);
      const app={db,http:router,nowMs:now,has:n=>services.has(n),get:n=>services.get(n),provide:(n,v)=>services.set(n,v)};
      ctx=offlineJobs.context();
      await register(app,{enabled:true,tables:prepared.tables,plugins,policies});
      const bodies=[];
      server=http.createServer((req,res)=>{
        const url=new URL(req.url,'http://local');
        void router.handle({method:req.method,path:url.pathname,query:url.search.slice(1),headers:req.headers,
          body:async()=>{const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);bodies.push(JSON.parse(body));return body;}},
          {get sent(){return res.headersSent;},get aborted(){return res.destroyed;},send:(code,headers,body)=>res.writeHead(code,headers).end(body)});
      });
      try{
        await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
        const onlineGame={...game,net:{online:true,economyAccountId:()=>account}};
        ports=createI1ClientPorts(onlineGame,{config:{http:`http://127.0.0.1:${server.address().port}`},
          session:{account:{id:account},accessToken:async()=>({ok:true,token:'fixture-access'})}});
        onlineJobs=await createI1ClientJobs(onlineGame,{prepared,ports,now,clock:()=>elapsed});
        const offer=(await onlineJobs.transport.offers()).jobs.find(row=>row.jobId===jobId);
        assert.equal(offer.available,true,JSON.stringify(offer));seed=offer.seed;
        const single=offlineJobs.solo.offers().find(row=>row.jobId===jobId);
        assert.equal(single.available,true,JSON.stringify(single));assert.deepEqual(single.task,offer.task);
        const events=eventsFor(offer.task),runs=[onlineJobs,offlineJobs].map(jobs=>createRunner({host:jobs.client.host,transport:jobs.transport,clock:()=>elapsed}));
        try{
          for(let i=0;i<runs.length;i++)await runs[i].start(i?single:offer);
          const other=offlineJobs.solo.offers().find(row=>row.available&&row.jobId!==jobId);
          assert.throws(()=>offlineJobs.solo.accept('solo',{taskId:other.taskId,reqId:7}),/not_eligible/);
          for(const event of events){elapsed=event.atMs;at=epoch+Math.ceil(elapsed);for(const run of runs)assert.equal(run.record(event),true);}
          elapsed=Math.ceil(Math.max(elapsed,offer.minDurationS*1000));at=epoch+elapsed;
          const position=events.findLast(e=>e.kind==='tel')?.payload;if(position)Object.assign(game.pState.pos,position);
          ctx=offlineJobs.context();
          const real=await runs[0].finish(),local=await runs[1].finish();
          assert.equal(real.valid,true,JSON.stringify(real));assert.equal(local.valid,true,JSON.stringify(local));
          for(const key of ['money','jobXp','quality','verifiedMinutes'])assert.equal(local[key],real[key],key);
          assert.ok(real.money>0);assert.ok(real.jobXp>0);
          const body=bodies.find(b=>b.events),again=await onlineJobs.transport.finish(body);
          assert.equal(again.replay,true);assert.equal(again.money,real.money);
          assert.deepEqual(Object.keys(body).sort(),['events','reqId','taskId']);assert.deepEqual(body.events,events);
          assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'",[account])).n,1);
          assert.equal(wallet.history(1000).filter(r=>r.kind==='solo_pending').length,1);
          assert.equal(offlineJobs.state().earnedToday,real.money);
        }finally{runs.forEach(r=>r.dispose());}
      }finally{ports?.dispose();onlineJobs?.dispose();offlineJobs.dispose();await new Promise(resolve=>server.close(resolve));}
    });
  }finally{await db.close();}
});
