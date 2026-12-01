await import('../../tests/net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {syncBuiltinESMExports} from 'node:module';
const {runEntry, checkNegativeEntries, origins, jobs, offerSeed, startTime, evidence} = await import('../../tests/v2/g13gear1_entry.test.mjs');
const {createDb} = await import('../src/db/db.js');
const {migrate} = await import('../src/db/migrate.js');
const {createRouter} = await import('../src/http/router.js');
const {createServices} = await import('../src/app.js');
const {register: registerJobs} = await import('../src/api/jobs4.js');
const {register: registerCatches} = await import('../src/game/jobs4/service.js');
const {register: registerSo} = await import('../src/api/so.js');
const {register: registerTalents} = await import('../src/api/talents.js');
const {bindV2Bus, v2bus} = await import('../src/game/v2/bus.js');
const {createI1JobComposition} = await import('../src/game/v2/integration/jobs.js');
const {createI1Collection} = await import('../src/game/v2/integration/collection.js');
const {createI1ClientPorts} = await import('../../js/v2/integration/ports.js');
const {createQuest3Store} = await import('../src/game/quest3_store.js');
const {loadQuest3Content, createQuest3Engine, questCycle} = await import('../src/game/quest3_engine.js');
const {loadV2StoryContent} = await import('../src/game/quest3_world.js');
const {createOrigin, loadOriginTables} = await import('../src/game/origin.js');
const {memoryStorage} = await import('../../tools/qa/i1d_fixtures.mjs');
const {RIVER_FISH} = await import('../../js/shared/v2/jobs/service/design.js');

async function world(t) {
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});
  t.after(()=>db.close());await migrate(db);
  const stops=[],sessions=new Map(),accounts=new Map(),events=[],bodies=new Map();
  const router=createRouter({allowNoOrigin:true}),store=createQuest3Store(db);
  let activeTime=()=>startTime;
  const now=()=>activeTime();
  const app={...createServices(),db,nowMs:now,http:router,config:{v2:{enabled:true},quest3:{enabled:true}},
    bus:{on:()=>()=>{}},timers:{every:()=>()=>{}},onStop:fn=>stops.push(fn)};
  const unbind=bindV2Bus();
  t.after(async()=>{for(const stop of stops.reverse()) await stop();unbind();});
  v2bus.on('v2.shift.done',payload=>events.push({kind:'v2.shift.done',payload}));
  const ctx=id=>({canPlay:true,age:'18+',gameHour:8,position:accounts.get(id)?.game.pState.pos,
    jobIdleMs:0,accountCreatedAt:startTime,playedMinutesToday:0});
  app.provide('v2bus',v2bus);
  app.provide('auth',{verifyAccess:async id=>accounts.has(id)?{sub:id}:null});
  app.provide('quest3Authority',{context:ctx});
  app.provide('social',{sessionOf:id=>sessions.get(id)});
  app.provide('sessions',{byAccount:sessions});
  app.provide('playtime',{usedTodayS:()=>0});
  await registerTalents(app);
  registerSo(app);
  const collection=createI1Collection({so:()=>app.get('so')});
  await registerCatches(app,{onCatches:collection.onCatches,soProvider:collection.soProvider});
  const composition=await createI1JobComposition(app);
  await registerJobs(app,{...composition,bus:v2bus,enabled:true});
  const content=await loadV2StoryContent(await loadQuest3Content());
  const engine=createQuest3Engine({db,store,content,config:{enabled:true},now});
  stops.push(()=>engine.close());
  const origin=createOrigin({db,tables:await loadOriginTables(),authority:{context:ctx},quest3:engine,now});
  // Exercise the real registered routes without a listening socket. Only the
  // four-byte offer seed is deterministic. Task, photo and account IDs are real.
  async function request(url, init) {
    const {pathname,search}=new URL(url),id=init.headers.authorization.slice(7);
    if(pathname==='/v1/jobs4/finish') bodies.set(id,JSON.parse(init.body));
    const original=crypto.randomBytes;
    if(pathname==='/v1/jobs4') {
      crypto.randomBytes=(n,...args)=>{
        if(n!==4||args.length) return original(n,...args);
        const bytes=Buffer.alloc(4);bytes.writeUInt32LE(offerSeed+accounts.get(id).index);return bytes;
      };
      syncBuiltinESMExports();
    }
    let result;
    try {
      await router.handle({method:init.method,path:pathname,query:search.slice(1),headers:init.headers,
        body:async()=>Buffer.from(init.body??'')},{send:(status,headers,body)=>{result=new Response(body,{status,headers});}});
    } finally {
      if(pathname==='/v1/jobs4'){crypto.randomBytes=original;syncBuiltinESMExports();}
    }
    return result;
  }
  return {
    storage:memoryStorage(),db,accounts,
    ports(game,id){return createI1ClientPorts(game,{config:{http:'http://game.test'},fetch:request,
      session:{account:{id},accessToken:async()=>id}});},
    async player({game,daily,index,now:readTime}) {
      activeTime=readTime;
      const {id}=await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(now())]);
      accounts.set(id,{game,index});
      sessions.set(id,{accountId:id,state:'active',get entity(){return {...game.pState.pos,spd:0,yaw:0,mode:0};},get lastAcceptT(){return now();},channel:1});
      const {quest,step}=daily,progress=async()=>(await store.getState(id)).progress.find(p=>p.questId===quest.id);
      return {
        id,async origin(){
          const view=await origin.state(id);
          const items=(await db.one('SELECT items FROM v2_origin WHERE account_id=$1',[id]))?.items??[];
          assert.deepEqual(view.items,items.map(row=>row.id));return {...view,items};
        },async choose(choice){
          try{return await origin.choose(id,{origin:choice,reqId:0},ctx(id));}
          catch(e){if(e.status===409)return {error:e.message};throw e;}
        },
        async prepareDaily(){
          await store.saveProgress(id,{questId:quest.id,version:quest.version,status:'active',stepId:step.id,counters:{},
            choices:{definition:quest},eventIds:[]},{cycle:questCycle(quest,now())});
        },
        async dispatch(kind,event){
          const before=await progress();
          await origin.consumeEvent(kind,event);
          const after=await progress();assert.deepEqual(after,before);
          return {before:before.stepId,after:after.stepId};
        },
        events:()=>events.filter(e=>e.payload.accountId===id),
        balance:async()=>(await store.getState(id)).wallet.balance,
        async catches(){
          await app.get('jobs4Service').syncCatches(id);
          const {rows}=await db.query('SELECT task_id AS "taskId",idx,species_id AS "speciesId",weight_g AS "weightG",rare FROM v2_fish_catch WHERE account_id=$1 ORDER BY task_id,idx',[id]);
          return rows.map(r=>({...r,soId:RIVER_FISH.find(f=>f.id===r.speciesId).soId}));
        },
        finishBody:()=>bodies.get(id),
      };
    },
  };
}

test('Six first-day accounts complete both jobs through the online phone and PGlite authorities',async t=>{
  const server=await world(t),rows=[];
  for(const [index,originId] of origins.entries()) for(const jobId of jobs)
    await t.test(originId+' '+jobId,async()=>rows.push(await runEntry({originId,index,jobId,server})));
  assert.equal(rows.length,12);
  const ids=new Set(rows.map(row=>row.taskId));
  assert.equal(ids.size,rows.length);
  for(const row of rows){
    const other=rows.find(r=>r.player!==row.player&&r.jobId===row.jobId);
    const account=server.accounts.get(other.player),ports=server.ports(account.game,other.player);
    try{
      const result=await ports.request({method:'POST',path:'/v1/jobs4/finish',body:{taskId:row.taskId,reqId:0,events:[]}});
      assert.equal(result.ok,false);assert.equal(result.status,403);
      if(row.receipt.photoId){
        const album=await ports.request({path:'/v1/so/album'});
        assert.ok(album.ok);assert.ok(!album.data.photos.some(photo=>photo.id===row.receipt.photoId));
      }
    }finally{ports.dispose();}
  }
  evidence('online',rows);
  await t.test('Missing gear, unavailable offers and unfinished inputs', () => checkNegativeEntries(server));
});
