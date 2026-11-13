import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createV2Registry} from '../../js/v2/registry.js';
import {createI1Solo} from '../../js/v2/integration/solo.js';
import {createI1Content} from '../../js/v2/integration/ports.js';
import {realRoads,measure} from './fixtures/nx27/real_roads.mjs';
import {SIDEWALK_TOP} from '../../js/xsection.js';
import {cartPlacementOk} from '../../js/shared/v2/own.js';
import {prepareShop4,mount} from '../../js/phone/shop4.js';
import {rawBands} from './fixtures/nx27/real_roads.mjs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const NOW=Date.UTC(2026,10,9,3);
const content=await createI1Content({fetch:async url=>new Response(await fs.readFile(new URL(url)))}).preflight();
let serial=0;
const intent=(kind,args={})=>({kind,requestId:'nx27_'+String(++serial).padStart(8,'0'),...args});
async function soloFixture(extra={}){
  const registry=createV2Registry();registry.init({v2:{buildFlag:true}});
  const game={v2:registry,net:null,world:{roadNet:realRoads().net},pState:{pos:{x:-6,z:57.5}}};
  const solo=await createI1Solo({registry,game,tables:content.tables,storage:null,now:()=>NOW,...extra});
  return {game,registry,solo,shop:registry.solo('shop4')};
}
const geometryModule=()=>import('../../js/v2/shop_geometry.js');
const dataModule=()=>import('../../js/v2/shop_geometry_data.js');
const witnesses=JSON.parse(await fs.readFile(new URL('./fixtures/nx27/witnesses.json',import.meta.url)));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const placePosition=w=>({x:w.x,z:w.z,sidewalk:true});
async function buy(f){
  const price=content.tables.shops.places.find(row=>row.id==='cart').buy;
  assert.equal(f.solo.wallet.credit('nx27_funds_'+(++serial),price).ok,true);
  const result=f.shop.command(intent('buy_cart'));assert.equal(result.ok,true);return result.lotId;
}
function gameFixture(){
  const registry=createV2Registry();registry.init({v2:{buildFlag:true}});
  return {registry,game:{v2:registry,net:null,world:{roadNet:realRoads().net},pState:{pos:{x:-6,z:57.5}}}};
}
const directParams=signal=>({signal,tables:content.tables,storage:null,now:()=>NOW});

test('NX27 default-I1 place_cart on measured current sidewalk uses real G8/G20 without injected geometry',async()=>{
  const witness=measure(-6,57.5);
  assert.equal(witness.offset,SIDEWALK_TOP);assert.equal(witness.water,false);
  assert.ok(witness.nearest.distance>witness.nearest.hw);
  assert.ok(witness.nearest.distance<witness.nearest.hw+witness.nearest.sw);
  const {game,solo,shop}=await soloFixture();
  try{
    const price=content.tables.shops.places.find(row=>row.id==='cart').buy;
    const start=solo.wallet.balance();assert.ok(start<price);
    const short=shop.command(intent('buy_cart'));assert.equal(short.code,'insufficient_funds');
    assert.equal(solo.wallet.balance(),start);
    assert.equal(solo.wallet.credit('nx27_lawful_fixture_funds',price,'solo_credit').ok,true);
    const before=solo.wallet.balance(),buy=shop.command(intent('buy_cart'));
    assert.equal(buy.ok,true);assert.equal(solo.wallet.balance(),before-price);
    const history=solo.wallet.history();assert.ok(history.some(row=>row.direction==='debit'&&row.amount===price));
    const result=shop.command(intent('place_cart',{lotId:buy.lotId}));
    assert.equal(result.ok,true,`expected placement on current sidewalk; got ${result.code}`);
    assert.deepEqual(result.state.places[0].position,{x:-6,z:57.5,sidewalk:true});
    assert.equal(result.state.places[0].open,true);assert.equal(solo.wallet.balance(),before-price);
    assert.ok(game.shop4Geometry);
  }finally{solo.dispose();}
});

test('NX27 Provides exports/version=1 and D7 bytes, IDs, coordinates, frames and all door exclusions are preserved',async()=>{
  const {SHOP_GEOMETRY_VERSION,createShopGeometry}=await geometryModule();
  const {SHOP_GEOMETRY_DATA_VERSION,SHOP_GEOMETRY_DATA:data,shopGeometryDataProblem}=await dataModule();
  assert.equal(SHOP_GEOMETRY_VERSION,1);assert.equal(SHOP_GEOMETRY_DATA_VERSION,1);assert.equal(typeof createShopGeometry,'function');
  for(const [file,regex]of [['js/v2/shop_geometry.js',/export const SHOP_GEOMETRY_VERSION\s*=\s*1\b/],
    ['js/v2/shop_geometry.js',/export function createShopGeometry\(/],['js/v2/shop_geometry_data.js',/export const SHOP_GEOMETRY_DATA_VERSION\s*=\s*1\b/]])assert.match(await fs.readFile(file,'utf8'),regex);
  assert.equal(shopGeometryDataProblem(data),null);assert.ok(Object.isFrozen(data.fronts[0].doorRects[0]));
  for(const source of data.provenance.sources){
    const bytes=await fs.readFile(new URL('./fixtures/nx27/input/'+source.file,import.meta.url));
    assert.equal(bytes.length,source.bytes);assert.equal(sha(bytes),source.sha256);
  }
  const fronts=JSON.parse(await fs.readFile(new URL('./fixtures/nx27/input/fronts.json',import.meta.url))).fronts;
  const hotspots=JSON.parse(await fs.readFile(new URL('./fixtures/nx27/input/cart_hotspots.json',import.meta.url))).hotspots;
  for(const f of data.fronts){const authored=fronts.find(row=>row.id===f.id);for(const key of Object.keys(f)){
    assert.deepEqual(f[key],key==='building'?{hintIndex:authored.building.hintIndex}:authored[key],f.id+':'+key);
  }}
  for(const h of data.hotspots){const authored=hotspots.find(row=>row.id===h.id);for(const key of Object.keys(h))assert.deepEqual(h[key],authored[key]);}
  const g=createShopGeometry({world:{roadNet:realRoads().net}});
  assert.equal(g.frontDoors().length,586);assert.equal(g.hotspots().length,40);
  assert.deepEqual(g.frontDoors(),data.fronts.flatMap(f=>f.doorRects));g.dispose();
});

test('NX27 generator is byte deterministic, check is read-only, and unapproved bytes are refused',async()=>{
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'nx27-gen-'));
  try{
    const input=path.resolve('tests/v2/fixtures/nx27/input'),generator='tools/v2/gen_shop_geometry.mjs';
    for(const name of ['a.js','b.js']){
      const result=spawnSync(process.execPath,[generator,'--input',input,'--out',path.join(tmp,name)],{encoding:'utf8',timeout:120000});assert.equal(result.status,0,result.stderr);
    }
    const a=await fs.readFile(path.join(tmp,'a.js'));assert.deepEqual(a,await fs.readFile(path.join(tmp,'b.js')));
    assert.deepEqual(a,await fs.readFile('js/v2/shop_geometry_data.js'));
    const before=await fs.stat(path.join(tmp,'a.js'));
    const check=spawnSync(process.execPath,[generator,'--input',input,'--out',path.join(tmp,'a.js'),'--check'],{encoding:'utf8'});
    assert.equal(check.status,0,check.stderr);assert.equal((await fs.stat(path.join(tmp,'a.js'))).mtimeMs,before.mtimeMs);
    await fs.cp(input,path.join(tmp,'input'),{recursive:true});await fs.appendFile(path.join(tmp,'input/fronts.json'),' ');
    const bad=spawnSync(process.execPath,[generator,'--input',path.join(tmp,'input'),'--out',path.join(tmp,'bad.js')],{encoding:'utf8'});
    assert.equal(bad.status,1);assert.match(bad.stderr,/source_hash:fronts.json/);await assert.rejects(fs.stat(path.join(tmp,'bad.js')),{code:'ENOENT'});
  }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('NX27 CURRENT real road proof rejects centreline, rounded junction, asphalt gap, water, elevated way, zero sidewalk and outside area',async()=>{
  const {createShopGeometry}=await geometryModule(),{net,deps,terrain}=realRoads(),g=createShopGeometry({world:{roadNet:net}});
  assert.equal(deps.R,g.diagnostics.coreRadius);assert.equal(deps.LAND_H,2);
  for(const [name,w]of Object.entries(witnesses)){
    const actual=measure(w.x,w.z);assert.equal(actual.offset,w.offset,name);assert.deepEqual(actual.nearest,w.nearest,name);
    assert.equal(g.sidewalk(w.x,w.z),name==='sidewalk',name);
    if(name==='roundedJunction'||name==='gap'){
      const bands=rawBands(w.x,w.z);assert.ok(bands.some(s=>s.sw>0&&s.distance>s.hw));assert.ok(bands.every(s=>!s.road));
      assert.equal(!!net.nearJunction(w.x,w.z),name==='roundedJunction');assert.ok(w.offset>0&&w.offset<0.2);
    }
  }
  assert.equal(terrain.isWater(witnesses.water.x,witnesses.water.z),true);
  assert.ok(witnesses.elevated.bridgeRi.some(ri=>terrain.ELEVATED_RI.has(ri)));
  assert.equal(witnesses.zeroSidewalk.nearest.sw,0);
  for(const p of [[NaN,0],[0,Infinity],[undefined,0],[1601,0],['-6',57.5]])assert.equal(g.sidewalk(...p),false);
  const before=JSON.stringify(g.diagnostics),doors=g.frontDoors();
  for(let i=0;i<100;i++)assert.equal(g.sidewalk(-6,57.5),true);
  assert.equal(g.frontDoors(),doors);assert.equal(JSON.stringify(g.diagnostics),before);assert.ok(Object.isFrozen(g));g.dispose();assert.equal(g.sidewalk(-6,57.5),false);
});

test('NX27 rematches every FRONT without trusting hintIndex, keeps unmatched exclusions, and audits every D7 point',async()=>{
  const {createShopGeometry}=await geometryModule(),{SHOP_GEOMETRY_DATA}=await dataModule();
  const game={world:{roadNet:realRoads().net}},data=structuredClone(SHOP_GEOMETRY_DATA);
  for(const f of data.fronts)f.building.hintIndex=0;
  const g=createShopGeometry(game,{data});
  assert.equal(g.diagnostics.matches.length,120);assert.equal(g.diagnostics.matches.filter(r=>r.matched).length,120);
  assert.ok(g.diagnostics.matches.some(r=>r.building!==r.hintIndex));
  assert.equal(g.diagnostics.fronts.length,120);assert.equal(g.diagnostics.hotspots.length,40);
  assert.equal(g.diagnostics.fronts.filter(r=>r.ok).length,105);assert.equal(g.diagnostics.hotspots.filter(r=>r.ok).length,25);
  assert.equal(g.diagnostics.hotspots.find(h=>h.id==='hs.k1.den_nghe').ok,false);
  // A plaza hint may coincide with real sidewalk; only the live query decides.
  assert.equal(g.diagnostics.hotspots.find(h=>h.id==='hs.k8.thanh_nien').ok,true);
  const unmatched=createShopGeometry(game,{buildings:{}});
  assert.equal(unmatched.diagnostics.matches.filter(r=>!r.matched&&r.reason==='building_data_unavailable').length,120);
  assert.deepEqual(unmatched.frontDoors(),g.frontDoors());assert.equal(unmatched.sidewalk(-6,57.5),true);
  const {EDGE}=await import('../../js/buildings_data.js'),first=data.fronts[0];
  const reversed=createShopGeometry(game,{buildings:{nB:1,vStart:[0,2],edge:[EDGE.FRONT,-1],
    x:[first.door.x+first.u[0],first.door.x-first.u[0]],z:[first.door.z+first.u[1],first.door.z-first.u[1]]}});
  assert.equal(reversed.diagnostics.matches[0].matched,false);assert.equal(reversed.diagnostics.matches[0].reason,'direction_over_10deg');
  assert.deepEqual(reversed.frontDoors(),g.frontDoors());
  g.dispose();unmatched.dispose();reversed.dispose();
});

test('NX27 every authored door rectangle, including its boundaries, excludes the cart centre without an invented buffer',async()=>{
  const {createShopGeometry}=await geometryModule(),g=createShopGeometry({world:{roadNet:realRoads().net}});
  for(const r of g.frontDoors())for(const [x,z]of [[(r.minX+r.maxX)/2,(r.minZ+r.maxZ)/2],[r.minX,r.minZ],[r.maxX,r.maxZ]]){
    assert.equal(cartPlacementOk([],{x,z,sidewalk:true},g.frontDoors(),g.hotspots()),false);
  }
  const r=g.frontDoors()[0],z=(r.minZ+r.maxZ)/2;
  assert.equal(cartPlacementOk([],{x:r.maxX+1e-8,z,sidewalk:true},[r],[]),true);g.dispose();
});

test('NX27 real G8 commands reject all 586 door centres and retain centre spacing, closed-cart and wallet behavior',async()=>{
  const f=await soloFixture();
  try{
    const first=await buy(f),second=await buy(f),balance=f.solo.wallet.balance();
    const g=f.game.shop4Geometry;
    for(const r of g.frontDoors()){
      f.game.pState.pos={x:(r.minX+r.maxX)/2,z:(r.minZ+r.maxZ)/2};
      assert.equal(f.shop.command(intent('place_cart',{lotId:first})).code,'place_invalid');
    }
    f.game.pState.pos={x:250,z:-464};assert.equal(f.shop.command(intent('place_cart',{lotId:first})).ok,true);
    for(const distance of [14.999,15]){
      const p={x:250+distance,z:-464};f.game.pState.pos=p;
      assert.equal(g.sidewalk(p.x,p.z),true);
      assert.equal(f.shop.command(intent('place_cart',{lotId:second})).ok,distance===15);
    }
    assert.equal(f.shop.command(intent('close',{lotId:first})).ok,true);
    f.game.pState.pos={x:250,z:-464};assert.equal(f.shop.command(intent('place_cart',{lotId:second})).ok,true);
    assert.equal(f.solo.wallet.balance(),balance);
  }finally{f.solo.dispose();}
});

test('NX27 G0 centre spacing below/at 15m, hotspot occupancy 2/3, closed carts, self and circle boundaries retain base rules',async()=>{
  const {createShopGeometry}=await geometryModule(),g=createShopGeometry({world:{roadNet:realRoads().net}}),p=placePosition(witnesses.sidewalk);
  assert.equal(g.sidewalk(p.x,p.z),true);
  const nearby={id:'other',x:p.x+15,z:p.z,live:true};
  assert.equal(cartPlacementOk([nearby],p,g.frontDoors(),g.hotspots()),true);
  assert.equal(cartPlacementOk([{...nearby,x:p.x+15-1e-8}],p,g.frontDoors(),g.hotspots()),false);
  assert.equal(cartPlacementOk([{...nearby,x:p.x,live:false}],p,g.frontDoors(),g.hotspots()),true);
  assert.equal(cartPlacementOk([{...nearby,x:p.x,id:'self'}],{...p,id:'self'},g.frontDoors(),g.hotspots()),true);
  const carts=[{x:p.x+20,z:p.z,live:true},{x:p.x-20,z:p.z,live:true},{x:p.x,z:p.z+20,live:true}];
  assert.equal(cartPlacementOk(carts.slice(0,2),p,g.frontDoors(),g.hotspots()),true);
  assert.equal(cartPlacementOk(carts,p,g.frontDoors(),g.hotspots()),false);
  assert.equal(cartPlacementOk(carts.map(c=>({...c,live:false})),p,g.frontDoors(),g.hotspots()),true);
  const h={x:0,z:0,radius:25},others=[{x:-20,z:0,live:true},{x:0,z:20,live:true},{x:0,z:-20,live:true}];
  assert.equal(cartPlacementOk(others,{x:25,z:0,sidewalk:true},[],[h]),false);
  assert.equal(cartPlacementOk(others,{x:25+1e-8,z:0,sidewalk:true},[],[h]),true);g.dispose();
});

test('NX27 shared G8 commands with four owners retain hotspot occupancy 2/3 on measured current sidewalks',async()=>{
  const {createOwnershipState}=await import('../../js/shared/v2/own.js');
  const {applyShopIntent}=await import('../../js/shared/v2/shop_sim.js');
  const {createLocalSoloStore}=await import('../../js/v2/solo/store.js');
  const {createSoloWallet}=await import('../../js/v2/solo/wallet.js');
  const {createShopGeometry}=await geometryModule(),geometry=createShopGeometry({world:{roadNet:realRoads().net}});
  const positions=[{x:-59,z:130},{x:-56.5,z:145},{x:-46.5,z:157.5},{x:-39,z:117.5}];
  try{
    const hotspot=geometry.hotspots().find(h=>h.id==='hs.k1.quan_hoa'),ids=[],owners=[],wallets=[],accounts={};
    const price=content.tables.shops.places.find(p=>p.id==='cart').buy;
    for(let i=0;i<4;i++){
      const owner='nx27_owner_'+i,wallet=createSoloWallet({store:createLocalSoloStore({storage:null}),tables:content.tables,now:()=>NOW});
      assert.equal(wallet.credit('nx27_cap_funds',price).ok,true);
      owners.push(owner);wallets.push(wallet);accounts[owner]={wallet:wallet.balance()};
    }
    let state=createOwnershipState(content.tables,{accounts});
    const command=(owner,kind,lotId,p)=>{
      const result=applyShopIntent(content.tables,state,owner,intent(kind,lotId?{lotId}:{}),{now:NOW,
        position:p?{...p,at:NOW,sidewalk:geometry.sidewalk(p.x,p.z)}:null,frontDoors:geometry.frontDoors(),hotspots:geometry.hotspots()});
      if(result.ok)state=result.state;return result;
    };
    for(const p of positions){
      assert.equal(geometry.sidewalk(p.x,p.z),true);
      assert.ok(Math.hypot(p.x-hotspot.x,p.z-hotspot.z)<=hotspot.radius);
      for(const q of positions)if(p!==q)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=15);
    }
    // Solo's unchanged holding limit is two. Four owners exercise the shared
    // hotspot rule without changing that limit or writing a purchased cart.
    for(let i=0;i<4;i++){
      const bought=command(owners[i],'buy_cart');assert.equal(bought.ok,true,bought.code);ids.push(bought.lotId);
      assert.equal(wallets[i].debit('nx27_cap_purchase',price,'front_buy').ok,true);
      assert.equal(state.accounts[owners[i]].wallet,wallets[i].balance());
    }
    for(let i=0;i<4;i++){
      const result=command(owners[i],'place_cart',ids[i],positions[i]);
      assert.equal(result.ok,i<3,result.code);
      if(i===3){assert.equal(result.code,'place_invalid');assert.equal(command(owners[i],'open',ids[i],positions[i]).code,'place_invalid');}
    }
    assert.equal(command(owners[0],'close',ids[0]).ok,true);
    assert.equal(command(owners[3],'place_cart',ids[3],positions[3]).ok,true);
    for(let i=0;i<4;i++)assert.equal(state.accounts[owners[i]].wallet,wallets[i].balance());
  }finally{geometry.dispose();}
});

test('NX27 phone and default I1 use the SAME registered adapter/provider and equal real placement/open decisions',async()=>{
  const f=await soloFixture(),controller=new AbortController(),provider=f.game.shop4Geometry;
  const api=await prepareShop4({game:f.game},directParams(controller.signal),{content,current:f.solo.current});
  try{
    assert.equal(api.adapter,f.shop);assert.equal(f.game.shop4Geometry,provider);assert.equal(api.adapter.store,f.solo.store);
    const lotId=await buy(f);
    for(const [name,w]of Object.entries(witnesses)){
      f.game.pState.pos={x:w.x,z:w.z};
      const one=f.shop.command(intent('place_cart',{lotId})),two=api.command(intent('open',{lotId}));
      assert.equal(one.ok,name==='sidewalk',name);assert.equal(two.ok,one.ok,name);assert.equal(two.code,one.code,name);
    }
    controller.abort();assert.equal(provider.sidewalk(-6,57.5),true);
    f.game.pState.pos={x:-6,z:57.5};assert.equal(f.shop.command(intent('open',{lotId})).ok,true);
  }finally{api.dispose();f.solo.dispose();}
  assert.equal(Object.hasOwn(f.game,'shop4Geometry'),false);assert.equal(provider.sidewalk(-6,57.5),false);
});

test('NX27 stale and future position evidence stays invalid through real G8; buy_cart uses the unchanged real wallet',async()=>{
  let observation={x:-6,z:57.5,sidewalk:true,at:NOW-2501};
  const f=await soloFixture({position:()=>observation});
  try{
    const id=await buy(f),balance=f.solo.wallet.balance();
    for(const at of [NOW-2501,NOW+1,NaN]){
      observation={...observation,at};assert.equal(f.shop.command(intent('place_cart',{lotId:id})).code,'place_invalid');
      assert.equal(f.shop.command(intent('open',{lotId:id})).code,'place_invalid');assert.equal(f.solo.wallet.balance(),balance);
    }
    observation={...observation,at:NOW-2500};assert.equal(f.shop.command(intent('place_cart',{lotId:id})).ok,true);
  }finally{f.solo.dispose();}
});

test('NX27 default I1 and direct phone placement share the command timestamp with a running clock',async()=>{
  let at=NOW;
  const f=await soloFixture({now:()=>at++});
  try{const id=await buy(f),result=f.shop.command(intent('place_cart',{lotId:id}));assert.equal(result.ok,true,result.code);}
  finally{f.solo.dispose();}
  const {game,registry}=gameFixture(),control=new AbortController();
  const api=await prepareShop4({game},{...directParams(control.signal),now:()=>at++});
  try{
    registry.solo('wallet').wallet.credit('nx27_running_clock_fund',300000);
    const cart=api.command(intent('buy_cart'));assert.equal(cart.ok,true);
    const result=api.command(intent('place_cart',{lotId:cart.lotId}));assert.equal(result.ok,true,result.code);
  }finally{api.dispose();control.abort();}
});

test('NX27 missing/truncated/reversed exclusions, frames, IDs and version fail closed for the ENTIRE provider',async()=>{
  const {createShopGeometry}=await geometryModule(),{SHOP_GEOMETRY_DATA:data}=await dataModule();
  const mutations=[d=>delete d.fronts[0].doorRects,d=>d.fronts[0].doorRects.pop(),d=>d.fronts[0].doorRects[0].minX=d.fronts[0].doorRects[0].maxX+1,
    d=>d.fronts.pop(),d=>d.hotspots.pop(),d=>d.hotspots[0].id=d.hotspots[1].id,d=>d.fronts[0].n=[2,0],d=>d.fronts[0].door.x=NaN,
    d=>d.version=2,d=>d.fronts[0].doorRects[0].minX+=0.2,d=>d.frame.z='north',d=>d.fronts[0].doorZone.hu-=0.2];
  const game={world:{roadNet:realRoads().net}};
  for(const mutate of mutations){const changed=structuredClone(data);mutate(changed);const g=createShopGeometry(game,{data:changed});
    assert.equal(g.diagnostics.validData,false);assert.equal(g.sidewalk(-6,57.5),false);assert.equal(cartPlacementOk([],placePosition(witnesses.sidewalk),g.frontDoors(),g.hotspots()),false);g.dispose();}
  for(const missing of [null,{},undefined])assert.equal(createShopGeometry(game,{data:missing}).sidewalk(-6,57.5),false);
  const receiver={calls:0,surfaceAt(x,z){assert.equal(this,receiver);this.calls++;return realRoads().net.surfaceAt(x,z);}};
  const actual=createShopGeometry({world:{roadNet:receiver}});assert.equal(actual.sidewalk(-6,57.5),true);assert.ok(receiver.calls>0);actual.dispose();
  for(const surfaceAt of [()=>NaN,()=>Infinity,()=>2.25,()=>0.126,()=>{throw Error('unavailable');}]){
    const g=createShopGeometry({world:{roadNet:{surfaceAt}}});assert.equal(g.sidewalk(-6,57.5),false);g.dispose();
  }
  assert.equal(createShopGeometry({}).sidewalk(-6,57.5),false);
});

test('NX27 malformed supplied providers never authorize default G8 place_cart/open; purchases retain wallet effects',async()=>{
  const {createShopGeometry}=await geometryModule(),{SHOP_GEOMETRY_DATA:data}=await dataModule();
  const malformed=[{sidewalk:()=>true},{version:1,sidewalk:()=>true,frontDoors:()=>[],hotspots:()=>[]},
    {version:2,sidewalk:()=>true,frontDoors:()=>data.fronts.flatMap(f=>f.doorRects),hotspots:()=>data.hotspots},
    createShopGeometry({world:{roadNet:realRoads().net}},{data:{version:1}})];
  for(const provider of malformed){
    const {registry,game}=gameFixture();game.shop4Geometry=provider;
    const solo=await createI1Solo({registry,game,tables:content.tables,storage:null,now:()=>NOW});
    const f={solo,shop:registry.solo('shop4')};
    try{const id=await buy(f),balance=solo.wallet.balance();
      for(const kind of ['place_cart','open'])assert.equal(f.shop.command(intent(kind,{lotId:id})).code,'place_invalid');assert.equal(solo.wallet.balance(),balance);
    }finally{solo.dispose();}assert.equal(game.shop4Geometry,provider);
  }
});

test('NX27 explicit position test ports retain authority with complete authored exclusions, without accepting an incompatible provider',async()=>{
  const {shopGeometryPorts}=await geometryModule(),{game,registry}=gameFixture();game.shop4Geometry={sidewalk:()=>true,frontDoors:()=>[],hotspots:()=>[]};
  let observation={x:0,z:0,at:NOW,sidewalk:true};
  const solo=await createI1Solo({game,registry,tables:content.tables,storage:null,now:()=>NOW,position:()=>observation});
  const f={solo,shop:registry.solo('shop4')};
  try{
    assert.equal(shopGeometryPorts(game).sidewalk(0,0),false);
    const id=await buy(f);assert.equal(f.shop.command(intent('open',{lotId:id})).ok,true);
    const {SHOP_GEOMETRY_DATA}=await dataModule(),r=SHOP_GEOMETRY_DATA.fronts[0].doorRects[0];
    observation={x:(r.minX+r.maxX)/2,z:(r.minZ+r.maxZ)/2,at:NOW,sidewalk:true};
    assert.equal(f.shop.command(intent('place_cart',{lotId:id})).code,'place_invalid');
  }finally{solo.dispose();}
});

test('NX27 leases borrow compatible providers with correct receivers and never dispose a caller provider',async()=>{
  const {createShopGeometry,acquireShopGeometry}=await geometryModule(),{game}=gameFixture(),source=createShopGeometry(game);let disposals=0;
  const supplied={version:1,sidewalk(x,z){assert.equal(this,supplied);return source.sidewalk(x,z);},
    frontDoors(){assert.equal(this,supplied);return source.frontDoors();},hotspots(){assert.equal(this,supplied);return source.hotspots();},dispose(){disposals++;}};
  game.shop4Geometry=supplied;const a=acquireShopGeometry(game,{enabled:true}),b=acquireShopGeometry(game,{enabled:true});
  assert.equal(a.provider,supplied);assert.equal(b.provider,supplied);assert.equal(a.ports.sidewalk(-6,57.5),true);
  a.release();assert.equal(b.ports.sidewalk(-6,57.5),true);b.release();b.release();assert.equal(disposals,0);assert.equal(game.shop4Geometry,supplied);source.dispose();
});

test('NX27 two direct phone lifetimes, abort and retained callers share one provider without breaking the other client',async()=>{
  const {game,registry}=gameFixture(),a=new AbortController(),b=new AbortController();
  const first=await prepareShop4({game},directParams(a.signal)),provider=game.shop4Geometry;
  const second=await prepareShop4({game},directParams(b.signal));assert.notEqual(first,second);assert.equal(first.adapter,second.adapter);
  assert.equal(second.adapter,registry.solo('shop4'));assert.equal(game.shop4Geometry,provider);
  a.abort();assert.equal(first.current(),false);assert.equal(provider.sidewalk(-6,57.5),true);
  const wallet=registry.solo('wallet').wallet;assert.equal(wallet.credit('nx27_direct_fund',300000).ok,true);
  const cart=second.command(intent('buy_cart'));assert.equal(second.command(intent('place_cart',{lotId:cart.lotId})).ok,true);
  b.abort();assert.equal(second.current(),false);assert.equal(provider.sidewalk(-6,57.5),false);assert.equal(Object.hasOwn(game,'shop4Geometry'),false);
  assert.throws(()=>first.command(intent('buy_cart')),/account_changed/);
  const retained=await prepareShop4({game},directParams());assert.equal(await prepareShop4({game},directParams()),retained);retained.dispose();
});

test('NX27 aborting one pending phone keeps the other client alive; disabling v2 during setup creates no wallet',async()=>{
  const original=globalThis.fetch;
  for(const mode of ['one_abort','flag_off']){
    const {game,registry}=gameFixture(),a=new AbortController(),b=new AbortController();let unblock;
    const wait=new Promise(resolve=>{unblock=resolve;});
    globalThis.fetch=async url=>{await wait;return new Response(await fs.readFile(new URL(url)));};
    try{
      const first=prepareShop4({game},{signal:a.signal,storage:null});
      const second=mode==='one_abort'?prepareShop4({game},{signal:b.signal,storage:null}):null;
      await new Promise(resolve=>setTimeout(resolve,20));
      if(mode==='flag_off')registry.init({v2:{search:'?v2=0'}});else a.abort();unblock();
      await assert.rejects(first,/account_changed|unavailable/);
      if(second){const api=await second;assert.equal(api.current(),true);assert.equal(game.shop4Geometry.sidewalk(-6,57.5),true);api.dispose();}
      else assert.deepEqual(registry.features(),[]);
      assert.equal(Object.hasOwn(game,'shop4Geometry'),false);
    }finally{unblock();a.abort();b.abort();globalThis.fetch=original;}
  }
});

test('NX27 direct phone before I1 shares its G20 wallet, passive facade, shop adapter and provider after phone close',async()=>{
  const {game,registry}=gameFixture(),signal=new AbortController(),api=await prepareShop4({game},directParams(signal.signal));
  const before=registry.solo('wallet'),provider=game.shop4Geometry;
  const solo=await createI1Solo({game,registry,tables:content.tables,storage:null,now:()=>NOW});
  try{
    assert.equal(solo.wallet,before.wallet);assert.equal(solo.store,before.store);assert.equal(solo.adapters.shop4,api.adapter);
    assert.equal(solo.adapters.shop4.passive,solo.adapters.passive);assert.equal(game.shop4Geometry,provider);
    signal.abort();assert.equal(provider.sidewalk(-6,57.5),true);
    const id=await buy({solo,shop:solo.adapters.shop4});assert.equal(solo.adapters.shop4.command(intent('place_cart',{lotId:id})).ok,true);
  }finally{api.dispose();solo.dispose();}assert.equal(Object.hasOwn(game,'shop4Geometry'),false);
});

test('NX27 phone before I1 retains the same live weather and G8 accrual as I1 before phone',async()=>{
  const rows=[];
  for(const phoneFirst of [true,false]){
    let at=Date.UTC(2026,10,6,0);
    const {game,registry}=gameFixture(),controller=new AbortController();game.weather={current:{state:'rain'}};
    let api,solo;
    try{
      if(phoneFirst)api=await prepareShop4({game},{...directParams(controller.signal),now:()=>at});
      solo=await createI1Solo({game,registry,tables:content.tables,storage:null,now:()=>at});
      const shop=solo.adapters.shop4,lotId=content.tables.shops.lots.find(l=>l.kind==='stall').id;
      assert.equal(solo.wallet.credit('nx27_accrual_funds',1500000).ok,true);
      for(const [kind,args]of [['claim',{lotId,hold:'rent'}],['menu',{lotId,shopType:'tra_da',price:3000}],
        ['restock',{lotId,quantity:100}],['open',{lotId}]]){
        const result=shop.command(intent(kind,args));assert.equal(result.ok,true,result.code);
      }
      at+=600000;
      const state=shop.state(),passive=solo.adapters.passive.load();assert.ok(state.places[0].till>0);
      rows.push({places:state.places,wallet:solo.wallet.balance(),earned:passive.earned,till:passive.till,cap:passive.cap});
    }finally{api?.dispose();solo?.dispose();controller.abort();}
  }
  assert.deepEqual(rows[0],rows[1]);
});

test('NX27 last release restores only its own property descriptor and never resurrects a stale replaced provider',async()=>{
  const {acquireShopGeometry}=await geometryModule(),{game}=gameFixture();
  const prior={value:undefined,enumerable:false,writable:true,configurable:true};Object.defineProperty(game,'shop4Geometry',prior);
  const a=acquireShopGeometry(game,{enabled:true}),provider=a.provider;a.release();assert.deepEqual(Object.getOwnPropertyDescriptor(game,'shop4Geometry'),prior);
  const b=acquireShopGeometry(game,{enabled:true}),replacement={sidewalk:()=>false};game.shop4Geometry=replacement;
  assert.equal(b.ports.sidewalk(-6,57.5),false);b.release();assert.equal(game.shop4Geometry,replacement);assert.equal(provider.sidewalk(-6,57.5),false);
});

test('NX27 setup failure, pending abort, account switch and I1 abort release geometry',async()=>{
  const {game,registry}=gameFixture();
  await assert.rejects(createI1Solo({game,registry,tables:{economy:{}},storage:null}),/i1_solo_unavailable/);
  assert.equal(Object.hasOwn(game,'shop4Geometry'),false);
  const saved=globalThis.fetch,control=new AbortController(),next=gameFixture();let unblock;
  const wait=new Promise(resolve=>{unblock=resolve;});
  globalThis.fetch=async url=>{await wait;return new Response(await fs.readFile(new URL(url)));};
  try{
    const pending=prepareShop4({game:next.game},{signal:control.signal,storage:null});
    await new Promise(resolve=>setTimeout(resolve,20));control.abort();unblock();await assert.rejects(pending,/account_changed|unavailable/);
    assert.equal(Object.hasOwn(next.game,'shop4Geometry'),false);assert.deepEqual(next.registry.features(),[]);
  }finally{unblock();globalThis.fetch=saved;}
  const f=await soloFixture(),provider=f.game.shop4Geometry;f.game.net={online:true,cfg:{v2:true},economyAccountId:()=> 'changed'};
  assert.equal(f.shop.command(intent('buy_cart')).code,'session_unavailable');assert.equal(provider.sidewalk(-6,57.5),false);f.solo.dispose();
  const signal=new AbortController(),last=await soloFixture({signal:signal.signal}),lastProvider=last.game.shop4Geometry;
  signal.abort();assert.equal(lastProvider.sidewalk(-6,57.5),false);assert.equal(last.solo.current(),false);
});

test('NX27 off defaults load no new geometry, touch no game hooks/store/wallet, and preserve saved bytes',async()=>{
  const result=spawnSync(process.execPath,['--import','./tests/net/register.mjs','tests/v2/fixtures/nx27/off_probe.mjs'],{encoding:'utf8',timeout:30000});
  assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/NX27_OFF unchanged/);
  const api={state(){}};assert.equal(await prepareShop4({game:{v2:{getV2Enabled:()=>false}}},{api}),api);
  const host={append(){throw Error('off_dom_write');}};
  const dispose=mount(host,{game:{v2:{getV2Enabled:()=>false}}});await dispose.ready;dispose();
});

test('NX27 online phone remains authoritative and sends only the unchanged G8 intent, without acquiring local geometry',async()=>{
  const registry=createV2Registry();registry.init({v2:{buildFlag:true}});let calls=0;
  const game={v2:registry,net:{online:true,cfg:{v2:true},economyAccountId:()=> 'online-fixture'}};
  Object.defineProperty(game,'shop4Geometry',{get(){throw Error('online_geometry_read');}});
  const ready={content,current:()=>true,ports:{account:'online-fixture',request:async request=>{calls++;assert.deepEqual(Object.keys(request.body).sort(),['kind','lotId','requestId']);return {ok:true,data:{ok:false,code:'place_invalid'}};}}};
  const api=await prepareShop4({game},{},ready),body=intent('place_cart',{lotId:'lot.k1.cart_fixture_1'});
  assert.equal((await api.command(body)).code,'place_invalid');assert.equal(calls,1);assert.deepEqual(registry.features(),[]);
});

test('NX27 all REQUIRES gates still match the real base contracts',async()=>{
  const gates=[
    ['js/v2/integration/solo.js',/export function createI1Solo\(/],
    ['js/v2/integration/solo.js',/sidewalk:game\.shop4Geometry\?\.sidewalk\?\.\(p\.x,p\.z\)===true/],
    ['js/phone/shop4.js',/export async function prepareShop4\(/],['js/v2/solo/shop4.js',/export function createSoloShop4\(/],
    ['js/shared/v2/own.js',/export const cartPlacementOk\s*=/],['js/shared/v2/shop_sim.js',/kind==='place_cart'\|\|kind==='open'/],
    ['js/xsection.js',/export const roadHW\s*=/],['js/xsection.js',/export const sidewalkW\s*=/],['js/xsection.js',/export const SIDEWALK_TOP\s*=/],
    ['js/roadnet.js',/export function buildRoadNet\(/],['js/roadnet.js',/const surfaceAt = \(x, z\) =>/],['js/world.js',/world\.roadNet = \{ junctions:/],
    ['js/rbdata.js',/export function rbData\(/],['js/buildings_data.js',/export function decodeRB\(/],
    ['js/terrain.js',/export const ELEVATED_RI = new Set\(/],['js/terrain.js',/export const WORLD_BOUNDS = WORLD/],
    ['js/terrain.js',/export function groundHeightNoDeck\(/],['js/v2/registry.js',/export const isV2Enabled=/],
  ];
  for(const [file,pattern]of gates)assert.match(await fs.readFile(file,'utf8'),pattern,file);
});
