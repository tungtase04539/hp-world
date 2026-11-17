await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {spawnSync}=await import('node:child_process');
const life=await import('../js/shared/life2.js');
const {GEAR_STALLS}=await import('../js/shared/gear_shops.js');
const {ROADS_DT}=await import('../js/mapdata.js');
const {roadHW}=await import('../js/xsection.js');
const {waterSD}=await import('../js/terrain.js');
const {segmentDistance,polyDistance}=await import('../tools/gen_kite_spots.mjs');
const {LM_MODULES,LM_BUDGETS,LM_TOTAL_BUDGETS,lmActiveList}=await import('../js/lm/registry.js');

test('ACTGEAR3 live commerce is at the counter, never at the obsolete invisible point',()=>{
 assert.deepEqual(life.MARKET,{id:'tam_bac_market',vi:'Chợ Sắt',en:'Chợ Sắt',x:-1110,z:277.25,r:4});
 assert.equal(life.GEAR_STALLS_LIVE,false);assert.equal(life.gearShops().length,1);
 assert.equal(life.atGearShop({x:-1056,z:210}),null);
 for(const stallsLive of [false,true]){
  const shop=life.atGearShop({x:-1110,z:277.25},{stallsLive});assert.equal(shop?.id,'tam_bac_market');
  assert.deepEqual(shop.door,{x:-1110,z:277.25});assert.equal(shop.r,4);
  assert.equal(life.atGearShop({x:-1110,z:281.251},{stallsLive}),null);
 }
 const source=fs.readFileSync(new URL('../js/life2.js',import.meta.url),'utf8');
 assert.match(source,/const liveGearShops=gearShops\(shopOptions\(\)\)/,'default shop participates in E/touch interaction');
 assert.match(source,/if\(!shop\.market&&current\(\)\)continue/,'the market is usable online while preview stalls stay solo');
 assert.match(source,/d<=Math\.min\(4,shop\.r\)/);
});

test('ACTGEAR3 routing and arrival share the new counter and four-metre opening radius',async()=>{
 const {nearestGearShop,arrivalDecision}=await import('../js/hobby/gear_hint.js');
 const {buildRoadGraph}=await import('../js/roadgraph.js'),{route,LIMIT}=await import('../js/map2/core.js');
 const graph=buildRoadGraph(ROADS_DT,{radius:LIMIT,margin:50,includeFootways:true});
 const paths=[],selected=nearestGearShop({x:30,z:95},{shops:life.gearShops(),previewRoute:door=>{paths.push(door);return route(graph,{x:30,z:95},door,'walk');}});
 assert.deepEqual(paths,[{x:-1110,z:277.25}]);assert.ok(selected.metres>0);assert.equal(selected.shop.id,'tam_bac_market');
 const watch={shop:selected.shop,until:1000},destination={id:'gearshop:tam_bac_market'};
 assert.equal(arrivalDecision(watch,{now:1,pos:{x:-1056,z:210},destination}),'wait');
 assert.equal(arrivalDecision(watch,{now:1,pos:{x:-1110,z:281.251},destination}),'wait');
 assert.equal(arrivalDecision(watch,{now:1,pos:{x:-1110,z:277.25},destination}),'open');
 assert.equal(arrivalDecision(watch,{now:1,pos:{x:-1110,z:277.25},destination,mounted:true}),'dismount');
});

test('ACTGEAR3 nine B2 envelopes preserve every approved B1 centre and facing',()=>{
 assert.ok(life.GEAR_STALL_MASSING,'B2 massing must be explicit');
 const pinned=[[-614,-14,.1544],[30,95,1.8744],[982.5,-1217.5,-2.7808],[-1081.3,-1134.9,-1.8285],[1532.3,-102.2,-1.8158],[223.4,1259,-.0997],[-98,-1554,1.5765],[678,-528,-1.6735],[-1304.3,-440.2,-1.5467]];
 assert.equal(life.GEAR_STALL_MASSING.length,9);
 for(const [i,m]of life.GEAR_STALL_MASSING.entries()){
  const [x,z,yaw]=pinned[i];assert.ok(Math.hypot(m.x-x,m.z-z)<=.5,m.b1);assert.equal(m.yaw,yaw);assert.equal(m.id,GEAR_STALLS[i].id);
  assert.deepEqual([m.width,m.depth,m.height],[2.4,1.6,2.4]);assert.equal(m.b1,'S'+(i+1));assert.ok(Object.isFrozen(m.footprint));
  for(const [u,v]of m.footprint){assert.ok(waterSD(u,v)>=1.5,m.b1+' water edge');for(const r of ROADS_DT)for(let j=1;j<r.pts.length;j++)assert.ok(segmentDistance(u,v,r.pts[j-1],r.pts[j])-roadHW(r)>=1.5,m.b1+' kerb/path');}
 }
});

test('ACTGEAR3 kiosk footprint and customer/gate approaches clear kerb, hoarding and props',()=>{
 const q=life.GEAR_KIOSK;assert.ok(q,'a physical kiosk must replace the point');
 assert.deepEqual(q.counter,{x:life.MARKET.x,z:life.MARKET.z});assert.deepEqual([q.width,q.depth,q.height],[3,2,2.6]);
 const footprint=life.gearFootprint(q),road=ROADS_DT.find(r=>r.id===37859174);
 for(const [x,z]of footprint){
  assert.ok(waterSD(x,z)>=1.5);assert.ok(z>274.74,'behind the real hoarding');
  for(let i=1;i<road.pts.length;i++)assert.ok(segmentDistance(x,z,road.pts[i-1],road.pts[i])-roadHW(road)>=1.5,'clear pedestrian corridor');
 }
 assert.ok(polyDistance(footprint,q.counter.x,q.counter.z)>=.4,'counter point is walkable');
 assert.ok(q.gate.x-q.gate.width/2-(q.x+q.width/2)>=2.9,'clear width beside gate');
 const result=spawnSync(process.execPath,['tools/gear_shop_obstacles.mjs'],{encoding:'utf8',timeout:120000,maxBuffer:32<<20});assert.equal(result.status,0,result.stderr);
 const obstacles=JSON.parse(result.stdout);
 for(const mass of life.GEAR_STALL_MASSING)for(const obstacle of obstacles)for(const [x,z]of mass.footprint)assert.ok(polyDistance(obstacle.poly,x,z)>=1.5,mass.b1+' '+obstacle.kind+' envelope clearance');
 for(const obstacle of obstacles){
  for(const [x,z]of footprint)assert.ok(polyDistance(obstacle.poly,x,z)>=.5,obstacle.kind+' footprint');
  for(let z=277;z<=279.8;z+=.2)assert.ok(polyDistance(obstacle.poly,q.counter.x,z)>=.75,obstacle.kind+' counter approach');
 }
});

test('ACTGEAR3 live LM module pins tier budgets, solid, text and night materials',async()=>{
 assert.equal(LM_MODULES.gear_kiosk,'gear_kiosk.js');assert.ok(lmActiveList().some(([id])=>id==='gear_kiosk'));
 assert.deepEqual(LM_BUDGETS.gear_kiosk,{3:650,1:92,calls:4});assert.deepEqual(LM_TOTAL_BUDGETS,{3:340000,1:142000});
 const {makeCtx,TARGETS}=await import('../js/lm/index.js'),{default:module}=await import('../js/lm/gear_kiosk.js');
 for(const tier of [0,1,2,3]){
  const world={facadeMats:[]},scene=null,{k,pend}=makeCtx('gear_kiosk',TARGETS.gear_kiosk,{world,groundHeightNoDeck:()=>2,LAND_H:2},scene);k.tier=tier;
  const info=module.build(k);let tris=0,calls=0;for(const B of pend.builders)for(const b of B.bufs.values()){tris+=b.i.length/3;calls++;for(const n of [...b.p,...b.n,...b.c,...b.u])assert.ok(Number.isFinite(n));}
  assert.equal(tris,tier<=1?88:616);assert.equal(calls,4);assert.equal(info.proxy,tier<=1);
  assert.equal(pend.solids.length,1);assert.deepEqual(pend.solids[0].ring,life.gearFootprint(life.GEAR_KIOSK));assert.equal(pend.solids[0].h,2.6);
  assert.equal(world.facadeMats.length,2);assert.ok(world.facadeMats.every(m=>m.emissive.getHex()>0));
  assert.ok(world.facadeMats.every(m=>!/gate/.test(m.name)),'closed gate never glows at night');
  assert.equal(pend.builders[0].bufs.get('gear_kiosk_body|core').i.length/3,tier<=1?48:516,'low proxy is four boxes (counter, lip, roof, back); high tier carries merchandise');
 }
 const source=fs.readFileSync(new URL('../js/lm/gear_kiosk.js',import.meta.url),'utf8');
 const fanLine=source.split(/\r?\n/).find(l=>l.includes('.48]'));
 const pts=Function('x','return '+fanLine.match(/poly\((.*)\)/)[1])(0);
 let nz=0;for(let i=0;i<4;i++){const [x1,y1]=pts[i],[x2,y2]=pts[(i+1)%4];nz+=x1*y2-x2*y1;}assert.ok(nz>0,'shuttle fans wound CCW seen from +Z (front-face, not culled)');
 assert.doesNotMatch(source,/\.fillText\(|\.strokeText\(/);assert.match(source,/contentTable\(COPY,'content\/v2\/ui\/gear_kiosk.json'\)/);assert.match(source,/drawUiText\(c,contentText\(copy,'goods','vi'\)/);
});
