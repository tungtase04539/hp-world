import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {registerHooks} from 'node:module';
import {gitHas} from '../helpers/env_gate.mjs';
import * as ports from '../../js/v2/integration/ports.js';
import {createI1Solo} from '../../js/v2/integration/solo.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {RULE_TABLE_SCHEMAS,validateRuleTable} from '../../js/shared/v2/index.js';
import {SHOP_GEOMETRY_DATA as D7} from '../../js/v2/shop_geometry_data.js';
import {SIDEWALK_TOP} from '../../js/xsection.js';
import {loadLiveShopWorld,SHOP_WORLD_VERSION} from '../../server/src/game/v2/shop_world.js';

// Resolve only the shipped browser import-map libraries. No world/device,
// catalog, geometry, store, wallet, registry or adapter substitutes participate.
const libraries=registerHooks({resolve(specifier,context,next){
  if(specifier==='three')return {url:new URL('../../lib/three.module.js',import.meta.url).href,shortCircuit:true};
  if(specifier.startsWith('three/addons/'))return {url:new URL('../../lib/jsm/'+specifier.slice(13),import.meta.url).href,shortCircuit:true};
  return next(specifier,context);
}});
after(()=>libraries.deregister());
const {realRoads,measure}=await import('./fixtures/nx27/real_roads.mjs');
const NOW=Date.UTC(2026,10,12,3),OVERLAY='content/v2/shop_world.json';
const read=file=>fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const sha=value=>createHash('sha256').update(value).digest('hex');
const fingerprint=value=>sha(JSON.stringify(value));
const core=row=>row.kind==='front'&&/^lot\.k[1-8]\.f\d{2}$/.test(row.id);
const coreRows=rows=>rows.filter(core).sort((a,b)=>a.id.localeCompare(b.id));
const canonicalStalls=JSON.parse(read('content/v2/shops.json')).lots.filter(row=>row.kind==='stall');
const sourceFiles=['js/v2/integration/ports.js','js/v2/integration/solo.js','js/v2/solo/shop4.js',
  'js/v2/solo/npc_identity.js','js/v2/solo/world.js','js/shared/v2/world/shop_catalog.js',
  'content/v2/shops.json',OVERLAY,'js/v2/shop_geometry.js','js/v2/shop_geometry_data.js',
  'server/src/game/v2/shop_world.js','server/src/game/shop4.js','server/src/game/shop4_queue.js',
  'js/world.js','tests/v2/fixtures/nx27/real_roads.mjs','tests/v2/nx154_front_catalog.test.mjs'];
const evidence={schema:'nx154-evidence/1',node:process.version,platform:process.platform,arch:process.arch,
  sourceHashes:Object.fromEntries(sourceFiles.map(file=>[file,sha(read(file))])),
  authoredSources:D7.provenance.sources,checks:[],replays:[]};
function save(){
  if(!process.env.OUT)return;
  const bytes=JSON.stringify(evidence,null,2)+'\n';
  assert.ok(Buffer.byteLength(bytes)<262144,'bounded evidence');
  const tag=process.env.NX154_EVIDENCE_TAG??'nx154';
  assert.match(tag,/^[a-z0-9_-]+$/);
  fs.writeFileSync(path.join(process.env.OUT,tag+'-evidence.json'),bytes);
}
after(save);
let serial=0;
const intent=(kind,args={})=>({kind,requestId:'nx154_'+String(++serial).padStart(8,'0'),...args});
function contentFiles(overrides={}){
  const calls=new Map();
  const content=ports.createI1Content({fetch:async(url,options)=>{
    const file=new URL(url).pathname.slice(new URL('../../',import.meta.url).pathname.length);
    calls.set(file,(calls.get(file)??0)+1);
    if(Object.hasOwn(overrides,file))return overrides[file](url,options);
    return new Response(fs.readFileSync(new URL(url)));
  }});
  return {content,calls};
}
function storage(){
  const data=new Map();
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}
async function soloFixture(t,tables,saved=storage(),extra={}){
  const registry=createV2Registry().init({v2:{buildFlag:true}});
  const game={net:{online:false,hudIdentity:()=>({playerId:'nx154_viewer'})},
    world:{roadNet:realRoads().net},pState:{pos:{x:-6,z:57.5}}};
  const solo=await createI1Solo({registry,game,tables,storage:saved,now:()=>NOW,...extra});
  t.after(()=>solo.dispose());
  return {registry,game,solo,shop:registry.solo('shop4'),saved};
}
function walletState(solo){return {balance:solo.wallet.balance(),wallet:solo.store.get('v2.wallet'),shop:solo.store.get('shop4.state')};}
function soloReplay(f,body,first,label){
  const before=walletState(f.solo),receipt=f.solo.store.get('shop4.receipt.'+body.requestId);
  for(let i=0;i<2;i++)assert.deepEqual(f.shop.command(body),first);
  assert.deepEqual(walletState(f.solo),before);
  assert.deepEqual(f.solo.store.get('shop4.receipt.'+body.requestId),receipt);
  evidence.replays.push({path:'registry.solo(shop4)',label,kind:body.kind,requestId:body.requestId,
    attempts:2,balance:before.balance,walletSha256:fingerprint(before.wallet),receiptSha256:fingerprint(receipt)});
}

// First assertion deliberately records the missing behavior on untouched base.
test('NX154 normal content -> solo registry: 120 core fronts, 150 unchanged stalls, real-road claims and durable replay',
  {timeout:60000},async t=>{
  const {content,calls}=contentFiles(),pending=content.preflight();
  assert.equal(content.preflight(),pending);
  const prepared=await pending,fronts=coreRows(prepared.tables.shops.lots);
  evidence.normal={frontCount:fronts.length,stallCount:prepared.tables.shops.lots.filter(row=>row.kind==='stall').length,
    fronts,stallIds:prepared.tables.shops.lots.filter(row=>row.kind==='stall').map(row=>row.id)};
  save();
  assert.equal(fronts.length,120,'normal createI1Content must expose all 120 core fronts (base returns zero)');
  const live=loadLiveShopWorld();t.after(()=>live.geometry.dispose());
  assert.equal(SHOP_WORLD_VERSION,'shop-world/1');
  assert.deepEqual(fronts,coreRows(live.tables.shops.lots),'complete core IDs and fields equal NYFa server tables');
  assert.deepEqual(fronts,D7.fronts.map(row=>({id:row.id,kind:'front',zone:row.zone})).sort((a,b)=>a.id.localeCompare(b.id)));
  assert.deepEqual(prepared.tables.shops.lots.filter(row=>row.kind==='stall'),canonicalStalls);
  assert.equal(prepared.tables.shops.lots.length,270);
  assert.equal(new Set(prepared.tables.shops.lots.map(row=>row.id)).size,270);
  for(let zone=1;zone<=8;zone++)assert.equal(fronts.filter(row=>row.zone==='k'+zone).length,15);
  const f=await soloFixture(t,prepared.tables),view=f.shop.state();
  assert.equal(f.solo.adapters.shop4,f.shop);
  assert.equal(f.shop.store,f.solo.store);assert.equal(f.registry.solo('wallet').wallet,f.solo.wallet);
  assert.deepEqual(coreRows(view.available),fronts);assert.deepEqual(view.catalog.lots,live.tables.shops.lots);
  assert.deepEqual(view.queues,Object.fromEntries([...Array.from({length:8},(_,i)=>'k'+(i+1)),'cho_sat'].map(zone=>[zone,0])));
  assert.equal(f.registry.solo('npc').accountId,'nx154_viewer','NXVb viewer identity injection retained');
  assert.equal(await createI1Solo({game:f.game,registry:f.registry,tables:prepared.tables}),f.solo);
  const prices=Object.fromEntries(prepared.tables.shops.places.map(row=>[row.id,row.buy]));
  const target=prices.front+prices.cart+100000,chunkMax=prepared.tables.economy.ledger.defaultCredit;
  evidence.soloPrerequisites={fundsTarget:target,chunkMax,rank:'default hoc_viec; solo claims require no queue rank',
    storage:'bounded in-memory Storage implementing the production local-save API',catalog:'unmodified content files',position:{x:-6,z:57.5}};
  let remaining=target-f.solo.wallet.balance(),chunks=0;
  while(remaining>0){const amount=Math.min(chunkMax,remaining);assert.equal(f.solo.wallet.credit('nx154_funds_'+(++chunks),amount).ok,true);remaining-=amount;}
  const witness=measure(-6,57.5);
  assert.equal(witness.offset,SIDEWALK_TOP);assert.equal(witness.water,false);
  assert.equal(f.game.shop4Geometry.sidewalk(-6,57.5),true);
  evidence.road={constructionSha256:realRoads().constructionSha256,witness,diagnostics:f.game.shop4Geometry.diagnostics};
  const buy=intent('buy_cart'),bought=f.shop.command(buy);assert.equal(bought.ok,true);soloReplay(f,buy,bought,'cart purchase');
  const place=intent('place_cart',{lotId:bought.lotId}),placed=f.shop.command(place);
  assert.equal(placed.ok,true,placed.code);assert.deepEqual(placed.state.places.find(row=>row.id===bought.lotId).position,{x:-6,z:57.5,sidewalk:true});
  soloReplay(f,place,placed,'real-road cart placement');
  const queue=intent('queue_join',{zone:'k1'}),beforeQueue=walletState(f.solo);
  assert.equal(f.shop.command(queue).code,'solo_no_queue');assert.deepEqual(walletState(f.solo),beforeQueue);
  assert.equal(f.solo.store.get('shop4.receipt.'+queue.requestId),undefined);
  const claim=intent('claim',{lotId:fronts[0].id,hold:'buy'}),before=f.solo.wallet.balance(),claimed=f.shop.command(claim);
  assert.equal(claimed.ok,true,claimed.code);assert.equal(f.solo.wallet.balance(),before-prices.front);
  assert.equal(claimed.state.places.find(row=>row.id===claim.lotId).holder,'solo');
  soloReplay(f,claim,claimed,'core front claim');
  const stable=walletState(f.solo),claimReceipt=f.solo.store.get('shop4.receipt.'+claim.requestId),provider=f.game.shop4Geometry;
  const conflict=f.shop.command({...claim,hold:'rent'});assert.equal(conflict.code,'idempotency_conflict');assert.deepEqual(walletState(f.solo),stable);
  f.solo.dispose();assert.equal(f.game.shop4Geometry,undefined);assert.equal(provider.sidewalk(-6,57.5),false);
  assert.equal(f.shop.command(intent('close',{lotId:claim.lotId})).code,'session_unavailable');
  assert.deepEqual(walletState(f.solo),stable);
  const reloadContent=contentFiles(),reloaded=await reloadContent.content.preflight();
  const second=await soloFixture(t,reloaded.tables,{...f.saved});
  assert.notEqual(second.solo.store,f.solo.store);assert.deepEqual(walletState(second.solo),stable);
  assert.deepEqual(second.solo.store.get('shop4.receipt.'+claim.requestId),claimReceipt);
  soloReplay(second,claim,claimed,'claim after fresh content/store reload');
  assert.deepEqual(second.shop.state().catalog.lots,prepared.tables.shops.lots);
  assert.equal(calls.get(OVERLAY),1);assert.equal(reloadContent.calls.get(OVERLAY),1);
  evidence.checks.push('normal content, complete server parity, real solo registry/road, claim, replay, reload, disposal');
});

test('NX154 real authority generates a front offer from queue_join and offer_accept replays without another debit',
  {timeout:120000},async t=>{
  const prepared=await contentFiles().content.preflight();
  assert.equal(coreRows(prepared.tables.shops.lots).length,120,'authority comparison starts with the normal I1 content');
  const [{createDb},{migrate},{createShop4},{createShop4Queue},{ledger},{register},{createServices,createBus}]=await Promise.all([
    import('../../server/src/db/db.js'),import('../../server/src/db/migrate.js'),import('../../server/src/game/shop4.js'),
    import('../../server/src/game/shop4_queue.js'),import('../../server/src/game/quest3_store.js'),
    import('../../server/src/game/v2/registry.js'),import('../../server/src/app.js'),
  ]);
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
  // The real enabled registry binds push listeners and the v2 ledger policy.
  // Construct its ordinary service/event ports without opening HTTP listeners.
  const stops=[],app={...createServices(),bus:createBus(),onStop:fn=>stops.push(fn)};
  await register(app,{enabled:true,features:[]});t.after(()=>stops.reverse().forEach(stop=>stop()));
  const live=loadLiveShopWorld();t.after(()=>live.geometry.dispose());
  assert.deepEqual(prepared.tables.shops.lots,live.tables.shops.lots);
  const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  const frontPrice=prepared.tables.shops.places.find(row=>row.id==='front').buy,funds=frontPrice+100000;
  evidence.authorityPrerequisites={funds,creditChunkMax:1500000,rank:{job:'quancoc',level:7},
    device:'synthetic test device row; no live authentication',clock:NOW,
    offers:'none inserted; createShop4Queue.run invokes the production offer generator'};
  for(let remaining=funds,n=0;remaining>0;n++){
    const amount=Math.min(1500000,remaining);await db.tx(q=>ledger(q,id,'nx154_fund_'+n,'fixture',amount));remaining-=amount;
  }
  await db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',7,0)",[id]);
  await db.query('INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at) VALUES($1,$2,$3,$4)',
    [id,Buffer.alloc(32,154),'nx154_test_device',new Date(NOW+86400000)]);
  const bus=app.get('v2bus'),emitted=[];t.after(bus.on('v2.queue.offer',row=>emitted.push(row)));
  const options={db,tables:prepared.tables,now:()=>NOW,bus,lotDoor:live.geometry.lotDoor,
    frontDoors:live.geometry.frontDoors,hotspots:live.geometry.hotspots};
  let shop=createShop4(options);
  const command=async body=>{const result=await shop.command(id,body);assert.equal(result.ok,true);return result;};
  const stall=canonicalStalls[0].id;
  await command(intent('claim',{lotId:stall,hold:'rent'}));await command(intent('open',{lotId:stall}));
  const join=intent('queue_join',{zone:'k1'}),joined=await command(join);
  assert.equal(joined.state.queues.k1,1);assert.deepEqual(joined.state.offers,[]);
  const queue=createShop4Queue({shop}),generated=await queue.run();
  assert.equal(generated.ok,true);assert.equal(generated.offers.length,1);
  const offer=generated.offers[0];assert.ok(coreRows(prepared.tables.shops.lots).some(row=>row.id===offer.lotId&&row.zone==='k1'));
  assert.equal(offer.accountId,id);assert.equal(emitted.length,1);
  assert.deepEqual((await shop.state(id)).offers,[offer]);
  const snapshot=async()=>({money:(await db.query('SELECT id,idempotency_key,source,amount,balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id',[id])).rows,
    receipts:(await db.query('SELECT request_id,intent,result FROM v2_shop4_commands WHERE account_id=$1 ORDER BY request_id',[id])).rows});
  const accept=intent('offer_accept',{lotId:offer.lotId,hold:'buy'}),accepted=await command(accept);
  assert.equal(accepted.state.wallet,funds-frontPrice);assert.equal(accepted.state.places.find(row=>row.id===offer.lotId).holder,id);
  assert.deepEqual(accepted.state.offers,[]);assert.equal(accepted.state.queues.k1,0);
  const stable=await snapshot();
  for(let i=0;i<2;i++)assert.deepEqual(await shop.command(id,accept),accepted);
  assert.deepEqual(await snapshot(),stable);
  await assert.rejects(shop.command(id,{...accept,hold:'rent'}),/idempotency_conflict/);assert.deepEqual(await snapshot(),stable);
  shop=createShop4(options);assert.deepEqual(await shop.command(id,accept),accepted);assert.deepEqual(await snapshot(),stable);
  assert.equal(stable.money.filter(row=>row.source==='front_buy').length,1);
  assert.equal(stable.receipts.filter(row=>row.request_id===accept.requestId).length,1);
  evidence.authority={offer,emitted,queuePosition:joined.state.queues.k1,acceptedLotId:accepted.lotId};
  evidence.replays.push({path:'real createShop4 + createShop4Queue',kind:accept.kind,requestId:accept.requestId,attempts:3,
    balance:accepted.state.wallet,ledgerSha256:fingerprint(stable.money),receiptsSha256:fingerprint(stable.receipts),reconstructedService:true});
  evidence.checks.push('genuine queue-generated core-front offer, offer_accept and durable authority replay');
});

test('NX154 preflight shares one overlay promise, freezes composed tables and preserves immutable raw cached inputs',async()=>{
  const {content,calls}=contentFiles();
  const raw=await content.json('content/v2/shops.json'),overlay=await content.json(OVERLAY);
  const before=fingerprint({raw,overlay}),pending=content.preflight();
  assert.equal(content.preflight(),pending);
  const [a,b]=await Promise.all([pending,content.preflight()]);assert.equal(a,b);
  const assertFrozen=value=>{if(value&&typeof value==='object'){assert.equal(Object.isFrozen(value),true);for(const child of Object.values(value))assertFrozen(child);}};
  assertFrozen(raw);assertFrozen(overlay);assertFrozen(a.tables);
  assert.notEqual(a.tables.shops,raw);assert.notEqual(a.tables.shops.lots,raw.lots);
  assert.equal(coreRows(raw.lots).length,0);assert.equal(coreRows(a.tables.shops.lots).length,120);
  for(let i=0;i<canonicalStalls.length;i++)assert.equal(a.tables.shops.lots[i],raw.lots[i]);
  assert.notEqual(a.tables.shops.lots.find(core),overlay.frontLots[0]);
  assert.throws(()=>{a.tables.shops.lots.push({});},TypeError);
  assert.throws(()=>{a.tables.shops.lots.find(core).zone='k8';},TypeError);
  assert.throws(()=>{overlay.frontLots[0].id='changed';},TypeError);
  assert.equal(fingerprint({raw,overlay}),before);
  assert.equal(await content.json('content/v2/shops.json'),raw);assert.equal(await content.json(OVERLAY),overlay);
  assert.equal(await (await content.response(OVERLAY)).text(),read(OVERLAY));
  assert.equal(calls.get(OVERLAY),1);assert.equal(content.paths().filter(file=>file===OVERLAY).length,1);
  assert.ok([...calls.values()].every(count=>count===1));
  assert.equal(validateRuleTable('shops',a.tables.shops),true);assert.equal(Object.hasOwn(RULE_TABLE_SCHEMAS,'shop_world'),false);
  evidence.checks.push('one cached overlay read, shared preflight, deep immutable inputs/results, ordinary rule schema');
});

test('NX154 normal content retains unrelated admitted rows and composes already admitted core fronts idempotently',async()=>{
  const ring={id:'lot.ring_a.nx154_existing',kind:'front',zone:'ring_a'},raw=JSON.parse(read('content/v2/shops.json'));
  const overlay=JSON.parse(read(OVERLAY));raw.lots.push(ring,overlay.frontLots[0]);
  const bytes=JSON.stringify(raw),{content}=contentFiles({'content/v2/shops.json':()=>new Response(bytes)});
  const prepared=await content.preflight(),cached=await content.json('content/v2/shops.json');
  assert.equal(prepared.tables.shops.lots.length,271);assert.equal(coreRows(prepared.tables.shops.lots).length,120);
  assert.equal(prepared.tables.shops.lots.find(row=>row.id===ring.id),cached.lots.find(row=>row.id===ring.id));
  assert.deepEqual(prepared.tables.shops.lots.filter(row=>row.kind==='stall'),canonicalStalls);
  const live=loadLiveShopWorld({tables:{shops:raw}});live.geometry.dispose();
  assert.deepEqual(prepared.tables.shops.lots,live.tables.shops.lots);
  assert.equal(JSON.stringify(cached),bytes);
  evidence.checks.push('admitted ring row retained, admitted core row not duplicated, canonical stall IDs unchanged');
});

test('NX154 malformed/missing overlay, source identity and rejected composition fail closed and stay cached',async t=>{
  const cases=[
    ['missing',()=>new Response('',{status:404}),/i1_content_unavailable:content\/v2\/shop_world.json:HTTP 404/],
    ['malformed JSON',()=>new Response('{'),/i1_content_unavailable:content\/v2\/shop_world.json:/],
    ['schema',world=>{world.schema='shop-world/0';},/shop_world:schema/],
    ['source identity',world=>{world.sources.fronts='0'.repeat(64);},/shop_world:source_identity/],
    ['rejected front row',world=>{world.frontLots[0].zone='k8';},/shop_world:front_row/],
    ['rejected stall mapping',world=>{world.stallDoorMap[0].doorRef='cho_sat_hall/invalid';},/shop_world:stall_reference/],
  ];
  for(const [label,corrupt,expected]of cases)await t.test(label,async()=>{
    const {content,calls}=contentFiles({[OVERLAY]:()=>{
      if(['missing','malformed JSON'].includes(label))return corrupt();
      const world=JSON.parse(read(OVERLAY));corrupt(world);return new Response(JSON.stringify(world));
    }});
    const pending=content.preflight();assert.equal(content.preflight(),pending);
    let rejected;await assert.rejects(pending,error=>{assert.match(error.message,expected);rejected=error;return true;});
    await assert.rejects(content.preflight(),error=>error===rejected);
    assert.equal(calls.get(OVERLAY),1);assert.equal(content.preflight(),pending);
    evidence.checks.push('cached refusal: '+label);
  });
});

test('NX154 ordinary shop rule validation remains active before overlay composition',async()=>{
  const raw=JSON.parse(read('content/v2/shops.json'));raw.counts.stalls=-1;
  const {content}=contentFiles({'content/v2/shops.json':()=>new Response(JSON.stringify(raw))});
  await assert.rejects(content.preflight(),/i1_content_unavailable:content\/v2\/shops.json:invalid_rule_table/);
  evidence.checks.push('ordinary shops validation still refuses invalid rows');
});

for(const mode of ['deadline','cancellation'])test('NX154 '+mode+' during overlay load aborts the request and caches the failure',
  {timeout:5000},async t=>{
  const controller=new AbortController();t.after(()=>controller.abort());
  let entered,aborts=0,fetches=0,overlaySignal;
  const started=new Promise(resolve=>entered=resolve);
  const content=ports.createI1Content({signal:controller.signal,timeoutMs:mode==='deadline'?25:1000,
    fetch:async(url,{signal})=>{
      if(!String(url).endsWith('/'+OVERLAY))return new Response(fs.readFileSync(new URL(url)));
      fetches++;overlaySignal=signal;
      return new Promise((_,reject)=>{
        const abort=()=>{aborts++;reject(signal.reason);};
        if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});entered();
      });
    }});
  const pending=content.preflight();pending.catch(()=>{});
  if(mode==='cancellation'){
    await Promise.race([started,pending.then(()=>assert.fail('preflight must await the overlay'))]);
    controller.abort(new Error('nx154_session_disposed'));
  }
  const expected=mode==='deadline'?/shop_world.json:timeout/:/shop_world.json:nx154_session_disposed/;
  let rejected;await assert.rejects(pending,error=>{assert.match(error.message,expected);rejected=error;return true;});
  assert.equal(content.preflight(),pending);
  await assert.rejects(content.preflight(),error=>error===rejected);
  await assert.rejects(content.json(OVERLAY),error=>error===rejected);
  assert.equal(fetches,1);assert.equal(aborts,1);assert.equal(overlaySignal.aborted,true);
  evidence.checks.push(mode+' overlay abort with cached failure');
});

test('NX154 aborted preflight does no fetch; a fresh session can recover from a cached overlay failure',async()=>{
  const controller=new AbortController();controller.abort(new Error('nx154_already_disposed'));let fetches=0;
  const stopped=ports.createI1Content({signal:controller.signal,fetch:()=>{fetches++;throw Error('unexpected');}});
  await assert.rejects(stopped.preflight(),/nx154_already_disposed/);assert.equal(fetches,0);
  const bad=contentFiles({[OVERLAY]:()=>new Response('',{status:404})});
  await assert.rejects(bad.content.preflight(),/shop_world.json/);await assert.rejects(bad.content.preflight(),/shop_world.json/);
  const fresh=contentFiles();assert.equal(coreRows((await fresh.content.preflight()).tables.shops.lots).length,120);
  assert.equal(bad.calls.get(OVERLAY),1);assert.equal(fresh.calls.get(OVERLAY),1);
  evidence.checks.push('abort before fetch; failure isolated to one content session');
});

test('NX154 disabled/online solo gates stay inert; account replacement and signal disposal retire owned adapters',async t=>{
  const prepared=await contentFiles().content.preflight();
  for(const online of [false,true]){
    const registry=createV2Registry().init({v2:{buildFlag:online,search:''}});
    const game={net:{online},get world(){assert.fail('gated solo path must not inspect geometry');}};
    const result=await createI1Solo({game,registry,tables:prepared.tables,storage:{getItem(){assert.fail('gated storage');}}});
    assert.equal(result.enabled,false);assert.deepEqual(registry.features(),[]);result.dispose();
  }
  for(const mode of ['account','signal']){
    const controller=new AbortController(),f=await soloFixture(t,prepared.tables,storage(),{signal:controller.signal});
    f.shop.state();const stable=walletState(f.solo),provider=f.game.shop4Geometry;
    if(mode==='account')f.game.net.hudIdentity=()=>({playerId:'nx154_replacement'});else controller.abort();
    assert.equal(f.shop.command(intent('claim',{lotId:D7.fronts[0].id,hold:'rent'})).code,'session_unavailable');
    assert.equal(f.solo.current(),false);assert.equal(f.game.shop4Geometry,undefined);assert.equal(provider.sidewalk(-6,57.5),false);
    assert.deepEqual(walletState(f.solo),stable);
  }
  evidence.checks.push('disabled/online no solo side effects; viewer identity and signal disposal release geometry and reject commands');
});

test('NX154 all Provides expressions and capability behavior match the production integration',async()=>{
  const source=read('js/v2/integration/ports.js');
  for(const expression of [/export const I1_SHOP_WORLD_VERSION\s*=\s*['"]shop-world\/1['"]/,/export function createI1Content\b/,
    /composeShopWorldTables\(tables,\s*shopWorld\)/,/json\(['"]content\/v2\/shop_world\.json['"]\)/])assert.match(source,expression);
  assert.equal(ports.I1_SHOP_WORLD_VERSION,SHOP_WORLD_VERSION);assert.equal(typeof ports.createI1Content,'function');
  assert.equal(coreRows((await contentFiles().content.preflight()).tables.shops.lots).length,120);
  evidence.checks.push('four Provides expressions and capability/catalog behavior');
});

test('NX154 pre-overlay solo saves admit core fronts while preserving owned stalls, carts, wallet and receipts',
  {timeout:10000},async t=>{
  // Mandatory historical fixture, declared through E10's existing input gate.
  // A missing pinned object fails; there is no skip, fallback or invented catalog.
  const baseline='8db5bb98801a6ac7d067bc9efbf7c885d53b531c';
  const spec=baseline+':js/v2/integration/ports.js';
  assert.equal(gitHas(spec),true,'the pinned pre-overlay loader is a required fixture');
  const pinned=execFileSync('git',['show',spec],{timeout:10000});
  assert.equal(sha(pinned),'3f38cb72539caf468c83b9e8423742299d9677c3d224bb495f16dc4f553c69cc');
  const baselineURL=new URL('../../js/v2/integration/ports.js?nx154_pre_overlay',import.meta.url).href;
  const historical=registerHooks({load(url,context,next){
    return url===baselineURL?{format:'module',source:pinned,shortCircuit:true}:next(url,context);
  }});
  t.after(()=>historical.deregister());
  const {createI1Content:oldContent}=await import(baselineURL);
  const oldPrepared=await oldContent({fetch:async url=>new Response(fs.readFileSync(new URL(url)))}).preflight();
  assert.equal(oldPrepared.tables.shops.lots.length,150);
  const saved=storage(),old=await soloFixture(t,oldPrepared.tables,saved);
  assert.equal(old.solo.wallet.credit('nx154_existing_save_funds',500000).ok,true);
  const cartIntent=intent('buy_cart'),cart=old.shop.command(cartIntent);assert.equal(cart.ok,true);
  assert.equal(old.shop.command(intent('place_cart',{lotId:cart.lotId})).ok,true);
  const stallIntent=intent('claim',{lotId:canonicalStalls[0].id,hold:'rent'}),stall=old.shop.command(stallIntent);
  assert.equal(stall.ok,true);
  const oldView=old.shop.state(),wallet=old.solo.store.get('v2.wallet');
  const receipts=[cartIntent,stallIntent].map(body=>old.solo.store.get('shop4.receipt.'+body.requestId));
  old.solo.dispose();
  const prepared=await contentFiles().content.preflight(),current=await soloFixture(t,prepared.tables,{...saved}),view=current.shop.state();
  const currentReceipts=[cartIntent,stallIntent].map(body=>current.solo.store.get('shop4.receipt.'+body.requestId));
  const replays=[cartIntent,stallIntent].map(body=>current.shop.command(body));
  const frontAttempt=current.shop.command(intent('claim',{lotId:D7.fronts[0].id,hold:'rent'}));
  evidence.existingSave={baseline,baselinePortsSha256:sha(pinned),fixtureFunds:500000,fixtureRank:'unchanged default hoc_viec',
    before:{tableLots:oldPrepared.tables.shops.lots.length,ownedIds:oldView.places.map(row=>row.id)},
    after:{tableLots:prepared.tables.shops.lots.length,catalogLots:view.catalog.lots.length,
      availableCoreFronts:coreRows(view.available).length,savedLots:Object.keys(current.solo.store.get('shop4.state').lots).length,
      ownedIds:view.places.map(row=>row.id),walletUnchanged:fingerprint(current.solo.store.get('v2.wallet'))===fingerprint(wallet),
      oldReceiptsUnchanged:fingerprint(currentReceipts)===fingerprint(receipts),oldReplaysUnchanged:fingerprint(replays)===fingerprint([cart,stall]),
      frontClaim:{ok:frontAttempt.ok,code:frontAttempt.code??null}},requiredCoreFronts:120};
  save();
  assert.deepEqual(view.catalog.lots,prepared.tables.shops.lots);
  assert.deepEqual(view.places,oldView.places,'existing owned stall and generated cart must survive');
  assert.deepEqual(current.solo.store.get('v2.wallet'),wallet);
  assert.deepEqual(currentReceipts,receipts);assert.deepEqual(replays,[cart,stall]);
  assert.equal(coreRows(view.available).length,120,'normal existing solo saves must admit all 120 core fronts without an account reset');
  assert.equal(view.catalog.lots.length,270);
  assert.equal(frontAttempt.ok,true,frontAttempt.code);
  evidence.checks.push('existing pre-overlay save admits fronts without losing owned rows, wallet or receipts');
});
