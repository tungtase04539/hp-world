#!/usr/bin/env node
// Explicit disposable-server controller. Imports install no server, timer or writer.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {createInterface} from 'node:readline';
import {createV2BotCapture,parseV2BotLine,V2_BOT_LOG_SCHEMA} from './v2_scenarios.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const fail=code=>{throw Error('nx110_'+code);};
const need=(condition,code)=>{if(!condition)fail(code);};
const label=value=>typeof value==='string'&&/^[a-z][a-z0-9_]{0,79}$/.test(value)?value:'unknown';
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'
  ?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:15000,maxBuffer:8*1024*1024});
const safeFailure=e=>/^(?:nx110|i1g)_[a-z0-9_]+$/.test(e?.message??'')?e.message:'nx110_run_failed';

function optionsOf(input){
  need(input&&Object.getPrototypeOf(input)===Object.prototype,'options');
  const allowed=['actors','gameMinutes','seed','runId','out','signal','onPhase','testClock','captureWritable','transport'];
  need(Object.keys(input).every(k=>allowed.includes(k)),'options');
  const o={actors:20,gameMinutes:30,seed:110,runId:'nx110_'+Date.now(),transport:'ws',...input};
  need(o.transport==='ws'||o.transport==='uws','options');
  need(Number.isSafeInteger(o.actors)&&o.actors>=1&&o.actors<=20,'options');
  need(Number.isFinite(o.gameMinutes)&&o.gameMinutes>0&&o.gameMinutes<=1440,'options');
  need(Number.isSafeInteger(o.seed)&&o.seed>=0&&o.seed<=0xffffffff,'options');
  need(typeof o.runId==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(o.runId),'options');
  need(typeof o.out==='string'&&o.out.length>0,'options');o.out=path.resolve(o.out);
  const relative=path.relative(root,o.out);
  need(relative.startsWith('..'+path.sep)||path.isAbsolute(relative),'options');
  need(!fs.existsSync(o.out)&&!fs.existsSync(o.out+'.summary.json'),'options');
  need(o.onPhase===undefined||typeof o.onPhase==='function','options');
  need(o.testClock===undefined||typeof o.testClock==='function','options');
  need(o.captureWritable===undefined||typeof o.captureWritable.write==='function','options');
  need(o.signal===undefined||o.signal instanceof AbortSignal,'options');
  return o;
}

// Packet captureRecipe: path, NUL, decimal byte length, NUL, tracked source bytes.
// This is nxz_source_v1, independent of the private I1g identity implementation.
function sourceIdentity(){
  const hash=createHash('sha256');
  const files=git('ls-files','-z','--','server/src','js/shared','content').split('\0').filter(Boolean).sort();
  need(files.length>0,'source_files');
  for(const file of files){const bytes=fs.readFileSync(path.join(root,file));hash.update(file+'\0'+bytes.length+'\0');hash.update(bytes);}
  const baseHash=git('rev-parse','HEAD').trim();need(/^[a-f0-9]{40}$/.test(baseHash),'source_head');
  return {baseHash,sourceHash:hash.digest('hex'),sourceFiles:files.length,sourceScheme:'nxz_source_v1'};
}
function configProjection(value,key=''){
  if(Array.isArray(value))return value.map(v=>configProjection(v));
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort()
    .filter(k=>!/(?:secret|password|credential|token|pepper|privatekey|hmackey)/i.test(k)&&!/^ports?$/i.test(k))
    .map(k=>[k,configProjection(value[k],k)]));
  if(typeof value==='string'&&(/(?:dir|path|root|file)$/i.test(key)))return value==='memory'?'memory':value?'[path]':'';
  return value;
}
function randomOrder(length,seed){
  const order=Array.from({length},(_,i)=>i);let state=seed>>>0;
  for(let i=length-1;i>0;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=state%(i+1);[order[i],order[j]]=[order[j],order[i]];}
  return order;
}
function choosePositions({geometry,roads,roadHW,sidewalkW,cartPlacementOk,qPos,dqPos,count,seed}){
  const positions=[],doors=geometry.frontDoors(),hotspots=geometry.hotspots();
  for(const ri of randomOrder(roads.length,seed)){
    const road=roads[ri],half=roadHW(road),width=sidewalkW(road);
    if(!Array.isArray(road.pts)||!Number.isFinite(half)||!Number.isFinite(width)||width<1)continue;
    for(let i=1;i<road.pts.length;i++){
      const [ax,az]=road.pts[i-1],[bx,bz]=road.pts[i],dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
      if(length<16)continue;
      for(let d=8;d<length;d+=18)for(const side of [-1,1]){
        const offset=side*(half+width/2),x=dqPos(qPos(ax+dx*d/length-dz*offset/length)),z=dqPos(qPos(az+dz*d/length+dx*offset/length));
        const pos={x,z,sidewalk:true};
        if(Math.hypot(x,z)>1500||!geometry.sidewalk(x,z))continue;
        if(!cartPlacementOk(positions.map(p=>({...p,live:true})),pos,doors,hotspots))continue;
        positions.push(pos);if(positions.length===count)return positions;
      }
    }
  }
  fail('legal_positions_unavailable');
}
const balance=async(db,id)=>Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]))?.balance??0);
async function receiptSnapshot(db,id){
  return db.one(`SELECT
    (SELECT count(*)::int FROM wallet_ledger WHERE account_id=$1) AS wallet,
    COALESCE((SELECT sum(amount)::bigint FROM wallet_ledger WHERE account_id=$1),0) AS net,
    (SELECT count(*)::int FROM game.v2_home_receipts WHERE account_id=$1) AS home,
    (SELECT count(*)::int FROM v2_shop4_commands WHERE account_id=$1) AS shop,
    (SELECT count(*)::int FROM v2_fleet_receipts WHERE account_id=$1 AND request_id<>'i1_accrual_cursor') AS fleet,
    (SELECT count(*)::int FROM v2_passive_credit WHERE account_id=$1 AND source='v2_till') AS collect`,[id]);
}
async function independent(db,actors){
  const result={walletRows:0,walletNet:0,passiveRows:0,passiveCredits:0,wallet:{},passive:{},balances:[]};
  for(const [index,a]of actors.entries()){
    const wallet=(await db.query(`SELECT source,count(*)::int AS count,sum(amount)::bigint AS amount FROM wallet_ledger
      WHERE account_id=$1 AND NOT(id=ANY($2::bigint[])) GROUP BY source ORDER BY source`,[a.account.id,a.baselineWallet])).rows;
    let delta=0;
    for(const r of wallet){need(/^[a-z][a-z0-9_.]{0,95}$/.test(r.source),'ledger_source');
      const v=result.wallet[r.source]??={count:0,amount:0};v.count+=r.count;v.amount+=Number(r.amount);result.walletRows+=r.count;delta+=Number(r.amount);}
    const passive=(await db.query(`SELECT source,count(*)::int AS count,sum(requested)::bigint AS requested,sum(applied)::bigint AS applied
      FROM v2_passive_credit WHERE account_id=$1 AND NOT(key=ANY($2::text[])) GROUP BY source ORDER BY source`,[a.account.id,a.baselinePassive])).rows;
    for(const r of passive){need(/^[a-z][a-z0-9_.]{0,95}$/.test(r.source),'passive_source');
      const v=result.passive[r.source]??={count:0,requested:0,applied:0};
      v.count+=r.count;v.requested+=Number(r.requested);v.applied+=Number(r.applied);result.passiveRows+=r.count;result.passiveCredits+=Number(r.applied);}
    const final=await balance(db,a.account.id);result.walletNet+=delta;
    result.balances.push({actor:index,opening:a.opening,delta,final});
    need(final>=0&&a.opening+delta===final,'reconciliation');
  }
  return result;
}
async function verifyCapture(file,run,expected,actors){
  const input=fs.createReadStream(file),reader=createInterface({input,crlfDelay:Infinity});
  let sequence=0,last,net=0,credits=0,walletRows=0,passiveRows=0;const receipts=new Set(),accounts=new Map();
  try{
    for await(const line of reader){
      need(Buffer.byteLength(line)<=V2_BOT_LOG_SCHEMA.maxLineBytes&&sequence<250000,'capture_bound');
      const row=parseV2BotLine(line);need(row.sequence===sequence++,'capture_sequence');
      for(const field of ['runId','seed','baseHash','sourceHash','configHash'])need(row[field]===run[field],'capture_identity');
      if(row.receipt){need(!receipts.has(row.receipt),'capture_duplicate');receipts.add(row.receipt);}
      if(row.actor&&!accounts.has(row.actor))accounts.set(row.actor,{net:0,rows:0,credits:0,passive:0,reconciled:false});
      const a=accounts.get(row.actor);
      if(row.kind==='wallet'){need(row.source!=='fixture','fixture_in_capture');net+=row.net;walletRows++;a.net+=row.net;a.rows++;}
      if(row.kind==='passive'){credits+=row.passiveCredit;passiveRows++;a.credits+=row.passiveCredit;a.passive++;if(row.source==='v2_till')need(row.passiveCredit===0,'collect_double_count');}
      if(row.kind==='reconciliation'){
        need(row.detail.ok===true&&row.detail.walletRows===a.rows&&Number(row.detail.walletNet)===a.net&&row.detail.passiveRows===a.passive&&Number(row.detail.passiveCredits)===a.credits,'reconciliation');
        need(row.detail.openingBalance+a.net===row.detail.walletBalance,'reconciliation');a.reconciled=true;
      }
      last=row;
    }
  }finally{reader.close();input.destroy();}
  need(last?.kind==='stop'&&last.detail.reconciliationOk===true,'capture_stop');
  need(accounts.size===actors&&[...accounts.values()].every(a=>a.reconciled),'reconciliation');
  need(walletRows===expected.walletRows&&net===expected.walletNet&&passiveRows===expected.passiveRows&&credits===expected.passiveCredits,'reconciliation');
  return {lines:sequence,walletRows,walletNet:net,passiveRows,passiveCredits:credits};
}

/** Owns one fresh loopback PGlite server. Test-only observer, writer and clock
 * seams stay in RAM; the CLI exposes only the five documented scenario flags.
 * No fixture writes to ownership, offers, providers, tills or captured receipts.
 */
export async function runOwnershipScenario(input={}){
  const o=optionsOf(input),identity=sourceIdentity(),began=performance.now();
  let server,capture,finalFailure,failure,heartbeat,captureAt,run,independentResult,closing=false;
  const actors=[],clients=[],routes=[];
  const summary={schema:'nx110-ownership/1',runId:o.runId,seed:o.seed,status:'NO-GO',...identity,
    controllerHash:sha(fs.readFileSync(fileURLToPath(import.meta.url))),configScheme:'nxz_config_v1',
    actorsRequested:o.actors,actorsConnected:0,actorsCompleted:0,
    clock:{mode:o.testClock?'test':'real',gameMinutes:o.gameMinutes,minimumRealSeconds:null,elapsedRealSeconds:null,
      captureWallClock:'Date.now',serverClock:o.testClock?'explicit_test_clock':'real_monotonic_epoch'},
    errors:{server:0,http:0,bot:0,events:[]},fixture:null,catalog:null,
    offers:{accepted:0,schedulerWaitMs:0,producer:'registered_60000ms_shop4_reclaim_queue'},
    receipts:{rent:0,rentDebits:0},replays:{ok:true,checked:0},legal:{spacingOk:false,holdingCapsOk:false},
    reconciliationOk:false,cleanup:null,routes};
  let phase='initial';
  const observe=async name=>{phase=name;await o.onPhase?.({phase:name,server,actors,cleanup:summary.cleanup});};
  const checkSignal=()=>{if(o.signal?.aborted)fail('aborted');if(summary.errors.bot)fail('bot_failure');};
  async function pause(ms){
    checkSignal();if(ms<=0)return;
    await new Promise((resolve,reject)=>{
      const done=()=>{o.signal?.removeEventListener('abort',abort);resolve();};
      const timer=setTimeout(done,ms);
      const abort=()=>{clearTimeout(timer);o.signal?.removeEventListener('abort',abort);reject(Error('nx110_aborted'));};
      o.signal?.addEventListener('abort',abort,{once:true});
    });checkSignal();
  }
  async function until(fn,ms,code,intervalMs=100){const end=performance.now()+ms;do{checkSignal();if(await fn())return;await pause(intervalMs);}while(performance.now()<end);fail(code);}
  async function cohort(work){
    const results=await Promise.allSettled(actors.map(work));
    const rejected=results.find(r=>r.status==='rejected');if(rejected)throw rejected.reason;
  }
  const safeLog={child(){return this;},debug(){},info(){},warn(message){if(/failed|error|rejected|threw/i.test(message))this.error(message);},
    error(message){summary.errors.server++;if(summary.errors.events.length<20)summary.errors.events.push(String(message).replace(/[^a-zA-Z0-9_ ]/g,'').slice(0,100));}};
  async function drain(){
    // Producers have already received stop and their reverse-order disposers.
    // Drain queued transactions and require stable committed counts before close.
    let previous,stable=0;const end=performance.now()+10000;
    do{
      const state=await server.app.db.tx(q=>q.one(`SELECT (SELECT count(*) FROM wallet_ledger)::bigint AS wallet,
        (SELECT count(*) FROM v2_passive_credit)::bigint AS passive`));
      stable=equal(state,previous)?stable+1:0;previous=state;if(stable>=2)return;
      await new Promise(resolve=>setTimeout(resolve,100));
    }while(performance.now()<end);
    fail('producer_drain');
  }
  try{
    checkSignal();
    phase='imports';
    const [{bootTestServer,testConfig},{FEATURES},{I1_FEATURES,whenI1Ready},util,{publicConfig},clock,own,terrain,section,quant,{ingredientCost}]=await Promise.all([
      import('../test/helpers/client.mjs'),import('../src/main.js'),import('../src/game/v2/integration/server.js'),
      import('../test/core_util.mjs'),import('../src/config.js'),import('../../js/shared/v2/clock.js'),
      import('../../js/shared/v2/own.js'),import('../../js/terrain.js'),import('../../js/xsection.js'),
      import('../../js/shared/quant.js'),import('../../js/shared/v2/shop_sim.js')]);
    summary.clock.minimumRealSeconds=o.gameMinutes*clock.GAME_DAY_S/1440;
    // Ownership uses real HTTP/WS routes without requiring a native I/O backend.
    // Native admission remains explicit (and mandatory for the CLI below).
    summary.transport={requested:o.transport,actual:null};
    const config={...testConfig({INVITE_REQUIRED:'false',TRANSPORT:o.transport,NET_WORKERS:'0',QUEST3_ENABLED:'true',RELOCATE_RADIUS_M:'0'}),v2:{enabled:true}};
    summary.configHash=sha(JSON.stringify(configProjection(publicConfig(config))));
    run={runId:o.runId,seed:o.seed,baseHash:identity.baseHash,sourceHash:identity.sourceHash,configHash:summary.configHash};
    const lifetime={register(app){
      if(o.testClock)app.nowMs=()=>{const at=o.testClock();need(Number.isFinite(at)&&at>=0,'test_clock');return at;};
      // FIRST stop-hook owner: producers dispose before this hook, DB afterwards.
      app.onStop(async()=>{
        if(!capture)return;
        try{
          await drain();
          const result=await capture.close({actorsConnected:summary.actorsConnected,serverErrors:summary.errors.server,
            botErrors:summary.errors.bot,httpRequests:routes.length,aborted:!!failure});
          independentResult=await independent(app.db,actors);
          if(!o.captureWritable)summary.capture=await verifyCapture(o.out,run,independentResult,o.actors);
          need(result.reconciliation.ok,'reconciliation');summary.reconciliationOk=true;
        }catch(e){finalFailure=e;throw e;}
      });
    }};
    phase='boot';
    if(o.transport==='uws'){
      const {loadUws}=await import('../src/net/transport.js');
      need(loadUws(),'native_unavailable');
    }
    server=await bootTestServer({}, {config,log:safeLog,features:[['nx110_capture_lifetime',lifetime],...FEATURES]});
    summary.transport.actual=server.app.ws.kind;
    await whenI1Ready(server.app);
    for(const feature of I1_FEATURES)for(const service of feature.provides)need(server.app.has(service),'feature_missing');
    need(server.app.ws.kind===o.transport&&config.db.driver==='pglite','scenario_server');
    summary.features=I1_FEATURES.map(f=>({name:f.name,provides:[...f.provides]}));
    const tables=server.app.get('shop4WorldTables'),geometry=server.app.get('shop4Geometry');
    need(equal(server.app.get('shop4').tables,tables),'composed_tables');
    const baseShops=JSON.parse(fs.readFileSync(path.join(root,'content/v2/shops.json'),'utf8'));
    const stalls=tables.shops.lots.filter(l=>l.kind==='stall'),fronts=tables.shops.lots.filter(l=>l.kind==='front'&&/^lot\.k[1-8]\.f\d{2}$/.test(l.id));
    need(fronts.length===120&&stalls.length===150&&equal(stalls,baseShops.lots.filter(l=>l.kind==='stall')),'catalog');
    summary.catalog={coreFronts:fronts.length,stalls:stalls.length,total:tables.shops.lots.length,
      admittedRingRows:tables.shops.lots.filter(l=>/^lot\.ring_[ab]\./.test(l.id)).length,
      hash:sha(JSON.stringify(canonical(tables.shops))),unchangedStalls:true};
    phase='positions';
    const positions=choosePositions({geometry,roads:terrain.ROADS_DT,roadHW:section.roadHW,sidewalkW:section.sidewalkW,
      cartPlacementOk:own.cartPlacementOk,qPos:quant.qPos,dqPos:quant.dqPos,count:o.actors,seed:o.seed});
    const houses=JSON.parse(fs.readFileSync(path.join(root,'content/v2/houses.json'),'utf8'));
    const house=houses.rows.filter(h=>h.buy>0).sort((a,b)=>a.buy-b.buy)[0],rental=houses.rows.find(h=>h.id==='room');
    const vehicle=tables.fleet.rows.filter(v=>v.passivePerDay>0).sort((a,b)=>a.price-b.price||a.id.localeCompare(b.id))[0];
    const stockQuantity=20,price=tables.economy.living.tea,unitIngredient=ingredientCost(tables,price);
    const shopCosts=Object.fromEntries(['cart','stall','front'].map(kind=>[kind,tables.shops.places.find(p=>p.id===kind)]));
    const funding={houseBuy:house.buy,cartBuy:shopCosts.cart.buy,frontBuy:shopCosts.front.buy,
      fleetLicence:tables.fleet.licencePrice,fleetVehicle:vehicle.price,driverHire:tables.fleet.driverWage,
      ingredients:3*stockQuantity*unitIngredient,openDays:Object.values(shopCosts).reduce((n,p)=>n+(p.boughtFeePerOpenDay??p.rentPerOpenDay??0),0),
      homeReserve:rental.rentPerPlayedDay+house.utilities};
    const walletPerActor=Object.values(funding).reduce((a,b)=>a+b,0);
    need(Number.isSafeInteger(walletPerActor)&&walletPerActor>0&&walletPerActor<tables.economy.walletCap,'fixture_budget');
    const accountAgeSeconds=Math.ceil(Math.max(tables.economy.dailyCaps.firstAgeHours*3600,config.trust.l2.ageS,
      config.trust.l2.cleanDays*86400,config.safety.chatFreeCleanDays*86400))+1;
    const playSeconds=Math.max(config.trust.l2.playS,config.safety.chatFreeMinPlayS);
    summary.fixture={beforeCapture:true,openingIsIncome:false,walletPerActor,walletCap:tables.economy.walletCap,funding,
      creditChunkMax:tables.economy.ledger.defaultCredit,transportJob:'taxi',transportLevel:10,shopJob:'quancoc',shopLevel:7,
      accountAgeSeconds,playSeconds,idleSeconds:0,trustCap:2,ageBand:'18+',
      rental:rental.id,house:house.id,vehicle:vehicle.id,shopType:'tra_da',price,stockQuantity,positions,
      positionSource:'saved_character_spawn_then_real_ws_validator',seedControls:'position_order_and_front_zone_only'};
    phase='fixtures';
    const {ledger}=await import('../src/game/quest3_store.js');
    for(let i=0;i<o.actors;i++){
      checkSignal();const auth=await util.guest(server,'NxActor'+i,{ageBand:'18+'});actors.push({...auth,index:i});
      const id=auth.account.id;
      await server.app.db.tx(async q=>{
        const age=new Date(Date.now()-accountAgeSeconds*1000);
        await q.query('UPDATE accounts SET created_at=$2,trust_since=$2,play_seconds=$3,idle_seconds=0,trust_cap=2,last_play_at=now() WHERE id=$1',[id,age,playSeconds]);
        for(const [job,level]of [['taxi',10],['quancoc',7]])await q.query(`INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,$2,$3,0)
          ON CONFLICT(account_id,job_id) DO UPDATE SET level=$3,xp=0`,[id,job,level]);
        await q.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[positions[i].x,positions[i].z,id]);
        let remaining=walletPerActor-await balance(q,id),serial=0;need(remaining>=0,'fixture_opening');
        while(remaining){const amount=Math.min(tables.economy.ledger.defaultCredit,remaining);
          await ledger(q,id,`nx110_fixture:${i}:${++serial}`,'fixture',amount);remaining-=amount;}
      });
    }
    need(new Set(actors.map(a=>a.account.id)).size===o.actors,'distinct_actors');
    phase='connect';
    for(const a of actors){
      const connected=await util.connectPlayer(server,'NxActor'+a.index,{auth:a});clients.push(connected.c);a.client=connected.c;
      a.client.ws.on('error',()=>{if(!closing)summary.errors.bot++;});
      a.client.ws.on('close',()=>{if(!closing)summary.errors.bot++;});
      await a.client.op((await import('../../js/shared/protocol.js')).S2C.SNAPSHOT);
      a.session=server.app.get('sessions').byAccount.get(a.account.id);
      need(connected.welcome.spawn.x===positions[a.index].x&&connected.welcome.spawn.z===positions[a.index].z,'saved_spawn');
      a.send=()=>a.client.state({x:connected.welcome.spawn.x,z:connected.welcome.spawn.z,y:2+section.SIDEWALK_TOP,clientMs:Math.floor(server.app.nowMs())&65535});
      a.send();await until(()=>!a.session.v.pending&&a.session.lastAcceptT>=a.session.connectedAt,5000,'ws_accepted');
      need(a.session.v.extraFlags===0,'ws_flags');
      summary.actorsConnected++;
    }
    heartbeat=setInterval(()=>{for(const a of actors)if(!a.paused&&!closing){try{a.send();}catch{summary.errors.bot++;}}},300);
    await observe('prepared');
    for(const a of actors){
      a.opening=await balance(server.app.db,a.account.id);
      a.baselineWallet=(await server.app.db.query('SELECT id FROM wallet_ledger WHERE account_id=$1',[a.account.id])).rows.map(r=>r.id);
      a.baselinePassive=(await server.app.db.query('SELECT key FROM v2_passive_credit WHERE account_id=$1',[a.account.id])).rows.map(r=>r.key);
      need(a.baselineWallet.length+a.baselinePassive.length<=200000,'fixture_bound');
    }
    capture=await createV2BotCapture({enabled:true,db:server.app.db,out:o.out,writable:o.captureWritable,maxPending:64,run,
      actors:actors.map(a=>({accountId:a.account.id,cohort:'prepared_ownership',u18:false})),
      detail:{mode:o.testClock?'test_clock':'ownership',actors:o.actors,seconds:summary.clock.minimumRealSeconds,v2:1,
        scenarioSeed:o.seed,serverSeedsControlled:false,captureEnabled:true,scenarioHash:summary.controllerHash}});
    captureAt=performance.now();
    summary.clock.startedServerMs=server.app.nowMs();
    for(const f of I1_FEATURES)await capture.recordFeature(f.name,[...f.provides]);
    let serial=0;
    const intent=(kind,args={})=>({kind,requestId:'nx110_'+String(++serial).padStart(10,'0'),...args});
    const fleet=(action,args={})=>({action,requestId:'nx110_'+String(++serial).padStart(10,'0'),...args});
    async function call(a,url,body,expected=200,refusal){
      checkSignal();
      const action=url==='/v1/shop4/command'?body.kind:body.action;
      // A per-account pace respects the existing two-per-second shop limiter.
      if(url.startsWith('/v1/shop4')){await pause(Math.max(0,550-(performance.now()-(a.lastShopAt??-Infinity))));a.lastShopAt=performance.now();}
      if(['place_cart','open'].includes(body.kind)&&body.lotId===a.cart){
        a.paused=true;a.send();await pause(100);
      }
      let response;
      try{response=await fetch(server.game+url,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+a.accessToken},
        body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
        const reply=await response.json();
        need(routes.length<10000,'route_bound');routes.push({actor:a.index,route:url,action,status:response.status,
          refusal:response.status===200?null:label(reply.error??reply.code)});
        await capture.recordAction(a.account.id,{action,status:response.status,expectedRefusal:expected!==200,
          ...(refusal?{refusal}:{}),replay:a.replaying===true});
        if(response.status!==expected||refusal&&!JSON.stringify(reply).includes(refusal)){summary.errors.http++;fail('http_'+label(action));}
        return reply;
      }finally{a.paused=false;}
    }
    async function replay(a,url,body,result){
      const before=await receiptSnapshot(server.app.db,a.account.id);a.replaying=true;
      let again;try{again=await call(a,url,body);}finally{a.replaying=false;}
      const after=await receiptSnapshot(server.app.db,a.account.id);
      const sameResult=url==='/v1/services'&&body.action==='collect'
        ?again.replay===true&&equal({...again,replay:result.replay},result):equal(again,result);
      need(sameResult&&equal(before,after),'replay');summary.replays.checked++;
    }
    async function bought(a,url,body){const result=await call(a,url,body);await replay(a,url,body,result);return result;}
    async function supply(a,lotId){
      await call(a,'/v1/shop4/command',intent('menu',{lotId,shopType:'tra_da',price}));
      await call(a,'/v1/shop4/command',intent('restock',{lotId,quantity:stockQuantity}));
      const start=Math.floor(clock.gameHourFloat(server.app.nowMs()));
      await call(a,'/v1/shop4/command',intent('hours',{lotId,start,end:(start+23)%24}));
      await call(a,'/v1/shop4/command',intent('open',{lotId}));
    }
    await cohort(async a=>{
      const before=await receiptSnapshot(server.app.db,a.account.id),rent={action:'rent',houseId:rental.id,requestId:randomUUID()};
      const rented=await bought(a,'/v1/homes/v2/act',rent),after=await receiptSnapshot(server.app.db,a.account.id);
      const proof=await server.app.db.one(`SELECT o.hold,a.house_id FROM game.v2_home_owned o JOIN game.v2_home_active a USING(account_id)
        WHERE o.account_id=$1 AND o.house_id=$2`,[a.account.id,rental.id]);
      need(rented.active===rental.id&&proof?.hold==='rent'&&proof.house_id===rental.id&&after.home===before.home+1&&after.wallet===before.wallet,'rent_receipt');
      summary.receipts.rent++;summary.receipts.rentDebits+=after.wallet-before.wallet;
      await bought(a,'/v1/homes/v2/act',{action:'buy',houseId:house.id,requestId:randomUUID()});
      const cart=await bought(a,'/v1/shop4/command',intent('buy_cart'));a.cart=cart.lotId;
      need(typeof a.cart==='string','cart_receipt');
      await call(a,'/v1/shop4/command',intent('place_cart',{lotId:a.cart}));await supply(a,a.cart);
      // Select only existing free stall rows, never manufacture lot identities.
      const available=await server.app.db.one(`SELECT l.lot_id FROM v2_shop4_lots l LEFT JOIN v2_shop4_holders h USING(lot_id)
        WHERE l.kind='stall' AND h.lot_id IS NULL AND l.lot_id=$1`,[stalls[a.index].id]);
      need(available,'stall_unavailable');a.stall=available.lot_id;
      await bought(a,'/v1/shop4/command',intent('claim',{lotId:a.stall,hold:'rent'}));await supply(a,a.stall);
      const front=fronts[(a.index+o.seed)%fronts.length];a.zone=front.zone;
      const beforeRefusal=await receiptSnapshot(server.app.db,a.account.id);
      await call(a,'/v1/shop4/command',intent('offer_accept',{lotId:front.id,hold:'buy'}),409,'no_offer');
      need(equal(beforeRefusal,await receiptSnapshot(server.app.db,a.account.id)),'refusal_mutated');
      await bought(a,'/v1/shop4/command',intent('queue_join',{zone:a.zone}));
      await capture.scan();
    });
    const waitAt=performance.now();
    await observe('queued');
    await until(async()=>{
      const rows=(await server.app.db.query('SELECT account_id,lot_id,zone,offered_at,expires_at FROM v2_shop4_offers WHERE account_id=ANY($1::uuid[])',[actors.map(a=>a.account.id)])).rows;
      for(const a of actors)a.offer=rows.find(r=>r.account_id===a.account.id);
      return actors.every(a=>a.offer);
    },75000,'scheduled_offer_timeout');
    summary.offers.schedulerWaitMs=performance.now()-waitAt;
    await cohort(async a=>{
      need(fronts.some(l=>l.id===a.offer.lot_id&&l.zone===a.zone)&&a.offer.expires_at>a.offer.offered_at,'genuine_offer');
      a.front=a.offer.lot_id;
      await bought(a,'/v1/shop4/command',intent('offer_accept',{lotId:a.front,hold:'buy'}));summary.offers.accepted++;
      await supply(a,a.front);
      await bought(a,'/v1/fleet',fleet('licence'));
      const purchased=await bought(a,'/v1/fleet',fleet('buy',{kind:vehicle.id}));a.vehicle=purchased.vehicleId;
      await bought(a,'/v1/fleet',fleet('assign',{vehicleId:a.vehicle,slot:1}));
      await bought(a,'/v1/fleet',fleet('driver_hire',{vehicleId:a.vehicle}));
      await capture.scan();
    });
    await observe('owned');
    const accrualReady=performance.now()+Math.ceil(86400000/vehicle.passivePerDay)+100;
    await pause(Math.max(0,Math.max(captureAt+summary.clock.minimumRealSeconds*1000,accrualReady)-performance.now()));
    async function settle(a){
      // GETs use the normal producer state routes to settle committed accrual.
      for(const url of ['/v1/shop4','/v1/fleet']){
        const r=await fetch(server.game+url,{headers:{authorization:'Bearer '+a.accessToken},signal:AbortSignal.timeout(10000)});
        if(r.status!==200){summary.errors.http++;fail('state_http');}await r.json();
      }
    }
    if(!o.testClock){
      // A short capture can outlast the first fleet credit while a shop still
      // awaits its first customer. Observe committed earnings from both real
      // producers; coarse polls leave time for integer till accrual.
      await until(async()=>{
        await cohort(settle);
        const credits=(await server.app.db.query(`SELECT account_id,source FROM v2_passive_credit
          WHERE account_id=ANY($1::uuid[]) AND source IN ('shop4_passive','fleet_accrual') AND applied>0
          GROUP BY account_id,source`,[actors.map(a=>a.account.id)])).rows;
        return actors.every(a=>['shop4_passive','fleet_accrual'].every(source=>credits.some(r=>r.account_id===a.account.id&&r.source===source)));
      },120000,'passive_income_timeout',5000);
    }
    await cohort(async a=>{
      await settle(a);
      const collect={action:'collect',requestId:intent('collect').requestId};
      const day=clock.vnDay(server.app.nowMs()),before=await server.app.db.tx(q=>server.app.get('v2passive').load(q,a.account.id,day));
      await bought(a,'/v1/services',collect);
      const after=await server.app.db.tx(q=>server.app.get('v2passive').load(q,a.account.id,day));
      need(after.earned===before.earned,'collect_earned_reset');
      const holdings=(await server.app.db.query('SELECT kind,count(*)::int n FROM v2_shop4_holders WHERE account_id=$1 GROUP BY kind',[a.account.id])).rows;
      need(['cart','stall','front'].every(kind=>holdings.find(r=>r.kind===kind)?.n===1&&1<=tables.shops.limits[kind]),'holding_caps');
      summary.actorsCompleted++;await capture.scan();
    });
    const carts=(await server.app.db.query("SELECT data->'position' AS p FROM v2_shop4_holders WHERE kind='cart' AND open")).rows;
    need(carts.length===o.actors&&carts.every((r,i)=>carts.every((s,j)=>i===j||Math.hypot(r.p.x-s.p.x,r.p.z-s.p.z)>=15)),'cart_spacing');
    summary.legal={spacingOk:true,holdingCapsOk:true};
    await observe('before_stop');
  }catch(e){
    failure=e;summary.failure=safeFailure(e);summary.failurePhase=phase;
    summary.failureType=String(e?.name??'Error').replace(/[^A-Za-z]/g,'').slice(0,40);
    summary.failureLocations=String(e?.stack??'').split('\n').slice(1).filter(s=>s.includes(root))
      .map(s=>s.slice(s.indexOf(root)+root.length).replace(/[)?].*$/,'').slice(0,180)).slice(0,5);
  }
  finally{
    closing=true;clearInterval(heartbeat);
    for(const client of clients){try{await client.terminate();}catch{summary.errors.bot++;}}
    if(server){
      server.app.timers.clearAll();
      // Keep the loop alive until native uWS and PGlite have actually closed.
      const hold=setInterval(()=>{},1000);
      try{await server.app.stop('nx110_complete');}catch(e){failure??=e;}
      finally{clearInterval(hold);}
    }
    if(finalFailure){summary.captureFailure=safeFailure(finalFailure);failure=finalFailure;}
    summary.cleanup={timers:server?.app.timers.count??0,sockets:server?.app.ws.connections??0,
      clientWaiters:clients.reduce((n,c)=>n+c.waiters.length,0)};
    try{await observe('stopped');}catch(e){failure??=e;}
    if(captureAt){summary.clock.elapsedRealSeconds=(performance.now()-captureAt)/1000;
      summary.clock.observedGameMinutes=summary.clock.elapsedRealSeconds*1440/7175;
      summary.clock.endedServerMs=server.app.nowMs();
      summary.clock.elapsedServerSeconds=(summary.clock.endedServerMs-summary.clock.startedServerMs)/1000;}
    summary.totalElapsedSeconds=(performance.now()-began)/1000;
  }
  if(independentResult){summary.wallet=independentResult.wallet;summary.passive=independentResult.passive;
    summary.balances=independentResult.balances;
    summary.independent=Object.fromEntries(['walletRows','walletNet','passiveRows','passiveCredits'].map(k=>[k,independentResult[k]]));
    const testStimulus=o.testClock?(independentResult.passive.nx110_test_stimulus?.applied??0):0;
    summary.income={passiveEarned:independentResult.passiveCredits-testStimulus,
      collectedWalletTransfer:independentResult.wallet.v2_till?.amount??0,openingGrantsAreIncome:false,
      testStimulus};
  }
  if(!failure){
    try{
      need(summary.actorsConnected===o.actors&&summary.actorsCompleted===o.actors,'actor_completion');
      for(const source of ['house_buy','front_buy','fleet_buy','v2_till'])need(summary.wallet?.[source]?.count>0,'required_receipt');
      need(summary.independent?.passiveCredits>0,'passive_credit');
      need(summary.passive?.v2_till?.applied===0,'collect_double_count');
      need(summary.errors.server===0&&summary.errors.http===0&&summary.errors.bot===0,'unexpected_errors');
      need(summary.reconciliationOk&&Object.values(summary.cleanup).every(n=>n===0),'cleanup');
      summary.status='GO';
    }catch(e){failure=e;}
  }
  if(failure){summary.failure=safeFailure(failure);summary.status='NO-GO';if(summary.failure==='nx110_replay')summary.replays.ok=false;}
  const bytes=JSON.stringify(summary,null,2)+'\n';need(Buffer.byteLength(bytes)<=262144,'summary_bound');
  fs.writeFileSync(o.out+'.summary.json',bytes,{flag:'wx',mode:0o600});
  // Discard account identities and ephemeral guest credentials; the JSONL uses
  // the capture owner's RAM-only HMAC salt, destroyed by close().
  actors.length=0;clients.length=0;
  if(failure)throw Error(safeFailure(failure));
  return summary;
}

function cliArgs(args){
  const values={},names=new Set(['actors','game-minutes','seed','run-id','out']);
  for(let i=0;i<args.length;i++){
    const key=args[i]?.slice(2);need(args[i]?.startsWith('--')&&names.has(key)&&!Object.hasOwn(values,key),'options');
    const value=args[++i];need(typeof value==='string'&&!value.startsWith('--'),'options');values[key]=value;
  }
  return {actors:Number(values.actors??20),gameMinutes:Number(values['game-minutes']??30),seed:Number(values.seed??110),
    runId:values['run-id']??'nx110_'+Date.now(),out:values.out,transport:'uws'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const abort=new AbortController(),stop=()=>abort.abort();
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
  try{
    const s=await runOwnershipScenario({...cliArgs(process.argv.slice(2)),signal:abort.signal});
    console.log(JSON.stringify({runId:s.runId,status:s.status,actorsConnected:s.actorsConnected,actorsCompleted:s.actorsCompleted,
      requestedGameMinutes:s.clock.gameMinutes,minimumRealSeconds:s.clock.minimumRealSeconds,elapsedRealSeconds:s.clock.elapsedRealSeconds,
      reconciliationOk:s.reconciliationOk,cleanup:s.cleanup}));
  }catch(e){console.error(safeFailure(e));process.exitCode=1;}
  finally{process.off('SIGINT',stop);process.off('SIGTERM',stop);}
}
