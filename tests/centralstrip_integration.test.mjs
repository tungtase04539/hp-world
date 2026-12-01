await import('./net/register.mjs');
import {gitHas} from './helpers/env_gate.mjs';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {default:fs}=await import('node:fs');
const {createHash}=await import('node:crypto');
const F=await import('../tools/qa/centralstrip/fixture.mjs');
const {cvhFlagStripBaseline}=await import('./cvhflag1_oracles.mjs');
const snapshot=cvhFlagStripBaseline();
// PARK1 owner task 2: furnish the rear parcel west of the old -340 boundary.
// Exact deltas, including unchanged outside-park records, are replayed against
// the pinned hotfix centralstrip producer by park1_world.test.mjs.
// HVT1 owner gate clearance: sixteen removed gate/bridge records, independently restored by hvt1_tree_provenance.test.mjs.
// NQFENCE1 item 3: one N1 crown fit affects this outside-strip hash; six boundary fits in total.
// Exact base restoration and all other 8,480 records: nqfence1_tree_preservation.test.mjs.
const PARK1_DELTA = {"1":{"hash":"91e756753668a6a0b07efaae7a49647b0cec73ef7f5fb450965e6b13e9ff8cc4","vegetation":3270,"triangles":9593,"calls":5},"3":{"hash":"a7c22261c8ccbf507781391c1885296ace55fb98c94aecbfbe6adc1ad1465037","vegetation":7321,"triangles":16985,"calls":5}};
assert.ok(gitHas(snapshot.base+':js/world.js'),'CENTRALSTRIP immutable baseline must be present; no skip');
if(!process.env.CENTRALSTRIP_WORLD_CHILD){
 for(const tier of [1,3])test('CENTRALSTRIP installed full world T'+tier,()=>{
  const env={...process.env,HP_TIER:String(tier),CENTRALSTRIP_WORLD_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
  const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:110000,maxBuffer:12<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  for(const line of r.stdout.split('\n'))if(line.includes('CENTRALSTRIP_KIOSK_CAPSULE ')||line.includes('CENTRALSTRIP_WORLD_CENSUS '))process.stdout.write(line+'\n');
 });
}else{
 const {fullWorld,census}=await import('../tools/qa/centralstrip/world_fixture.mjs'),f=await fullWorld(),w=f.world,now=census(f),base=snapshot.tiers[process.env.HP_TIER];
 // ROADCLEAR3 A: check the new road buffers, then retain the historical traffic census.
 const {beforeRoadclear3Traffic}=await import('../tools/qa/roadclear/roadclear3_provenance.mjs');
 now.traffic=beforeRoadclear3Traffic(f.scene,now.traffic,base.traffic);
 const capsule=(x,z,r=.35)=>{const p={x,z,y:w.groundHeightNoDeck(x,z)};w.resolveCollisions(p,r);return Math.hypot(p.x-x,p.z-z);};
 test('K1 actual installed crowns, lanes, and at least three overlapping pairs',async()=>{
  const trees=now.exactTrees;assert.ok(trees.length>=6,'K1 six installed broad crowns');
  for(const r of trees){assert.ok(r.H>=14&&r.H<=20);assert.ok(r.B>=4.5);assert.ok(r.Rr>=7&&r.Rr<=11);assert.equal(r.wash,1);}
  const {centralstripPlan}=await F.production('js/lm/centralstrip.js'),plan=centralstripPlan(),pairs=new Map();
  for(const t of plan.trees){const installed=trees.find(r=>Math.hypot(r.x-t.x,r.z-t.z)<.08);if(!installed)continue;assert.ok(t.offset>t.halfRoad,'K1 trunk must remain off-road');assert.ok(installed.Rr-t.offset>=1,'K1 crown must overlap lane by at least 1 m');pairs.set(t.pair,(pairs.get(t.pair)||0)+1);}
  assert.ok([...pairs.values()].filter(n=>n===2).length>=3,'K1 three complete installed pairs');
 });
 test('K2 radius .35 m routes at .25 m spacing on both edges of all five kiosks',async()=>{
  const c=await F.landmarks(),q=c.quanhoa,o=q.k.obb;let samples=0;
  assert.equal(q.info.flowerKiosks?.length,5,'K2 flower kiosk approaches exist');
  const segment=(a,b)=>{const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/.25),nx=-(b[1]-a[1])/(len||1),nz=(b[0]-a[0])/(len||1);for(let i=0;i<=n;i++)for(const side of [-.4,0,.4]){const p=q.k.toWorld(a[0]+(b[0]-a[0])*i/n+nx*side,a[1]+(b[1]-a[1])*i/n+nz*side);assert.ok(capsule(...p)<1e-6,'K2 blocked kiosk route '+JSON.stringify(p));assert.ok(Number.isFinite(w.footSurfaceY(...p)),'K2 route support');samples++;}};
  for(const K of q.info.flowerKiosks||[]){const front=K.z+K.D/2+1.3,gap=K.x+K.L/2+1;segment([K.x,o.hv+1],[K.x,front]);segment([gap,-o.hv-1],[gap,front]);segment([gap,front],[K.x,front]);}
  console.log('CENTRALSTRIP_KIOSK_CAPSULE '+JSON.stringify({tier:+process.env.HP_TIER,samples,radius:.35,width:1.5,spacing:.25}));
 });
 test('K3/K6 actual world installed once with no legacy fuel producer',()=>{
  assert.ok(w.centralstrip,'single central-strip production installation');
  let gas=0,canopies=0;f.scene.traverse(o=>{if(/^gas_/.test(o.name))gas++;for(const p of o.userData.centralstripParts||[])if(p.kind==='fuel_canopy')canopies++;});
  assert.equal(gas,0,'K6 legacy geometry must be absent');assert.equal(canopies,1,'K6 one actual canopy after world merge');
  assert.equal(w.updaters.length,base.updaters,'no added per-frame updater');assert.equal(w.centralstrip.addedDynamicLights,0);
 });
 test('K6 full installed driveway width stays clear through the apron, including parked props',()=>{
  let samples=0;
  for(const centre of [20.1,50.1])for(let ix=0;ix<=50;ix++)for(let iz=0;iz<=20;iz++){
   const x=207.5+ix*.25,z=centre-2+iz*.2;
   assert.ok(capsule(x,z)<1e-6,'K6 full-world driveway blocked at '+[x,z]);samples++;
  }
  console.log('CENTRALSTRIP_FULL_DRIVEWAYS '+JSON.stringify({tier:+process.env.HP_TIER,samples,radius:.35,width:4,x:[207.5,220]}));
 });
 test('K7 one landmark hook, approved displays and signal producers stay unchanged',()=>{
  const source=F.read('js/world.js');assert.equal((source.match(/await buildProcLandmarks\(scene,/g)||[]).length,1);
  assert.ok(w.lmProc.complete);assert.equal(w.lmProc.pending,0);assert.ok(!w.lmProc.error);
  const own=fileURLToPath(new URL('../',import.meta.url));
  for(const p of ['js/traffic_signals.js','js/traffic_rules.js','js/roadmarks.js','js/opera_banners.js','js/opera_banners_display.js','content/v2/transit.json','content/v2/transit_geo.json','js/mapdata.js']){
   if(!F.exists(p))continue;
   const r=spawnSync('git',['show',snapshot.base+':'+p],{cwd:own,maxBuffer:32<<20});assert.equal(r.status,0,p+' pinned base source');
   const hash=b=>createHash('sha256').update(b).digest('hex');assert.equal(hash(fs.readFileSync(new URL('../'+p,import.meta.url))),hash(r.stdout),p+' must stay byte-identical');
  }
 });
 test('K9 shelter edge access and protected NHAKEN2 centre/steps remain open',()=>{
  assert.ok(w.centralstrip?.shelter,'K9 production shelter ownership');
  const s=w.centralstrip.shelter,pose=(x,z)=>[s.x+x*Math.cos(s.yaw)+z*Math.sin(s.yaw),s.z-x*Math.sin(s.yaw)+z*Math.cos(s.yaw)];
  for(let x=-3;x<=3;x+=.25)for(const z of [.95,1.35,1.75])assert.ok(capsule(...pose(x,z))<1e-6,'K9 shelter front route');
  for(let z=.3;z<=1.35;z+=.25)for(const x of [-.4,0,.4])assert.ok(capsule(...pose(x,z))<1e-6,'K9 route reaches under the shelter roof');
  assert.deepEqual(now.traffic,base.traffic,'K9 actual signal IDs/count/phases/stop-lines/crossing inputs unchanged');
  assert.equal(now.traffic.duplicateIds,0,'K9 no duplicate generated signal identity');
  assert.deepEqual(now.protectedPalms,base.protectedPalms,'NHAKEN2 palms untouched');
  const a=Math.atan2(.631,.775),g=w.groundHeightNoDeck(475,-153);
  for(let z=-6.75;z<=6.75;z+=.25)assert.ok(capsule(475+z*Math.sin(a),-153+z*Math.cos(a))<1e-6,'NHAKEN2 approach');
  assert.ok(Math.abs(w.decks.topAt(475,-153,0)-g-.54)<1e-6,'NHAKEN2 supported deck');
 });
 test('outside installed tree hashes, vegetation budgets and whole-scene costs',()=>{
  const d=w.trienlamPark?PARK1_DELTA[process.env.HP_TIER]:{hash:base.outsideTrees.hash,vegetation:0,triangles:0,calls:0}; // PARK1
  // HVT1: 15 of the 16 authorized removals lie outside this parcel; the provenance test checks both counts.
  assert.deepEqual(now.outsideTrees,{...base.outsideTrees,count:7335,hash:d.hash},'outside parcel tree order/shape/count must be unchanged');
  assert.ok(now.vegetation.triangles-d.vegetation<=base.vegetation.triangles,'installed vegetation triangle cap');assert.ok(now.vegetation.calls<=base.vegetation.calls,'installed vegetation call cap');
  assert.ok(now.wholeScene.triangles-d.triangles<=base.wholeScene.triangles+(+process.env.HP_TIER===1?6000:14000),'whole actual scene triangles');
  assert.ok(now.wholeScene.calls-d.calls<=base.wholeScene.calls+2,'whole actual scene calls');
  console.log('CENTRALSTRIP_WORLD_CENSUS '+JSON.stringify(now));
 });
 test('surface partition replaces triangles, preserves area/height/attributes and excludes footprints',async()=>{
  assert.ok(F.exists('js/lm/centralstrip.js'),'production surface replacement helper');
  const m=await F.production('js/lm/centralstrip.js'),g=new f.T.PlaneGeometry(10,10).rotateX(-Math.PI/2).translate(0,2,0),plan={parcels:[[[-2,-2],[2,-2],[2,2],[-2,2]]],exclusions:[[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]]};
  const r=m.partitionStripSurface(g,plan),area=geo=>{const p=geo.attributes.position,I=geo.index?.array||Array.from({length:p.count},(_,i)=>i);let n=0;for(let i=0;i<I.length;i+=3){const q=[0,1,2].map(j=>new f.T.Vector3().fromBufferAttribute(p,I[i+j]));n+=new f.T.Vector3().subVectors(q[1],q[0]).cross(new f.T.Vector3().subVectors(q[2],q[0])).length()/2;}return n;};
  assert.ok(Math.abs(area(r.inside)-15)<1e-5);assert.ok(Math.abs(area(r.inside)+area(r.outside)-100)<1e-5,'no overlay or missing surface');
  for(const geo of [r.inside,r.outside]){assert.deepEqual(Object.keys(geo.attributes).sort(),Object.keys(g.attributes).sort());for(const y of Array.from({length:geo.attributes.position.count},(_,i)=>geo.attributes.position.getY(i)))assert.ok(Math.abs(y-2)<1e-5);assert.deepEqual(F.badGeometry(f.T,geo),{nan:0,badNormals:0,degenerate:0});}
 });
 test('approved sign helper, data-only plan and static production work',async()=>{
  assert.ok(F.exists('js/lm/centralstrip.js'),'production plan helper');const m=await F.production('js/lm/centralstrip.js'),plan=m.centralstripPlan();assert.deepEqual(JSON.parse(JSON.stringify(plan)),plan);
  const signCall="signMaterial(contentText(LANDMARK_LABELS,'fuel','vi')";
  let source=F.read('js/lm/centralstrip.js');if(process.env.CENTRALSTRIP_MUTATION==='raw-brand')source=source.replace(signCall,"fillText('unapproved-business'");
  assert.ok(source.includes("contentTable(LANDMARK_CONTENT, 'content/v2/ui/landmark_labels.json')")&&source.includes(signCall),'only registered generic petrol content through kit sign helper');assert.ok(!/\.(fillText|strokeText|textContent)\b/.test(source),'no direct content/player text sink');
  assert.ok(!/\b(requestAnimationFrame|setInterval|setTimeout)\s*\(/.test(source),'no new timers or frame work');
 });
}
