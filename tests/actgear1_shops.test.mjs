await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {spawnSync}=await import('node:child_process');
const {GEAR_STALLS}=await import('../js/shared/gear_shops.js');
const {MARKET,FISHING_SPOTS,CHECKINS}=await import('../js/shared/life2.js');
const {KITE_SPOTS}=await import('../js/shared/kite_spots.js');
const {ROADS_DT}=await import('../js/mapdata.js');
const {waterSD}=await import('../js/terrain.js');
const {RB_B64}=await import('../js/buildings_real.js');
const {decodeRB}=await import('../js/buildings_data.js');
const {LM_POLY}=await import('../js/landmark_polys.js');
const {TARGETS}=await import('../js/lm/index.js');
const {roadHW}=await import('../js/xsection.js');
const {LIMIT,route}=await import('../js/map2/core.js');
const {buildRoadGraph}=await import('../js/roadgraph.js');
const {segmentDistance,polyDistance}=await import('../tools/gen_kite_spots.mjs');
test('ACTGEAR1 generated nine-core layout independently meets every land, footprint, road and coverage gate',()=>{
 assert.equal(GEAR_STALLS.length,9);assert.equal(new Set(GEAR_STALLS.map(row=>row.id)).size,9);
 const spots=[...FISHING_SPOTS,...KITE_SPOTS].filter(row=>row.zone==='core'),graph=buildRoadGraph(ROADS_DT,{radius:LIMIT,margin:50,includeFootways:true});
 const rb=decodeRB(RB_B64),polys=[...Object.entries(LM_POLY).filter(([id])=>id!=='square').map(([,poly])=>poly),TARGETS.svd_lachtray.site];
 for(let b=0;b<rb.nB;b++){const poly=[];for(let v=rb.vStart[b];v<rb.vStart[b+1];v++)poly.push([rb.x[v],rb.z[v]]);polys.push(poly);}
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 for(const stall of GEAR_STALLS){
  assert.equal(stall.zone,'core');assert.equal(stall.r,15);assert.ok(Math.hypot(stall.x,stall.z)<=LIMIT-20);
  assert.ok(waterSD(stall.x,stall.z)>=3);assert.ok(waterSD(stall.door.x,stall.door.z)>=3);
  assert.ok(Math.abs(dist(stall,stall.door)-1.6)<1e-8);assert.ok(Math.abs(stall.x*10-Math.round(stall.x*10))<1e-6);assert.ok(Math.abs(stall.z*10-Math.round(stall.z*10))<1e-6);
  const c=Math.cos(stall.yaw),s=Math.sin(stall.yaw),corners=[[-1.2,-.8],[-1.2,.8],[1.2,.8],[1.2,-.8]].map(([x,z])=>[stall.x+x*c+z*s,stall.z-x*s+z*c]);
  for(const poly of polys){assert.ok(polyDistance(poly,stall.x,stall.z)>=1.5,stall.id);for(const [x,z]of corners)assert.ok(polyDistance(poly,x,z)>=1.5,stall.id+' corner');}
  let roadBest=Infinity,yaw=0;
  for(const road of ROADS_DT)for(let i=1;i<road.pts.length;i++){
   const a=road.pts[i-1],b=road.pts[i],d=segmentDistance(stall.x,stall.z,a,b);
   if(['p','s','t','r'].includes(road.c))assert.ok(d-roadHW(road)>=4,stall.id+' carriageway');
   if(d<roadBest){roadBest=d;const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((stall.x-a[0])*dx+(stall.z-a[1])*dz)/(dx*dx+dz*dz||1)));yaw=Math.atan2(a[0]+t*dx-stall.x,a[1]+t*dz-stall.z);}
  }
  assert.ok(Math.abs(Math.atan2(Math.sin(yaw-stall.yaw),Math.cos(yaw-stall.yaw)))<=.000051,stall.id+' faces road');
  let snap=Infinity;for(const edge of graph.edges){const points=edge.xs?.length?Array.from(edge.xs,(x,i)=>[x,edge.zs[i]]):[[graph.nodes[edge.a].x,graph.nodes[edge.a].z],[graph.nodes[edge.b].x,graph.nodes[edge.b].z]];for(let i=1;i<points.length;i++)snap=Math.min(snap,segmentDistance(stall.door.x,stall.door.z,points[i-1],points[i]));}assert.ok(snap<=30);
  for(const kite of KITE_SPOTS)assert.ok(dist(stall,kite)>=kite.r+2);for(const fish of FISHING_SPOTS)assert.ok(dist(stall,fish)>=8);for(const point of CHECKINS)assert.ok(dist(stall,point)>=12);
  for(const other of GEAR_STALLS)if(other!==stall)assert.ok(dist(stall,other)>=25);
  const nearest=[...spots].sort((a,b)=>dist(stall,a)-dist(stall,b)).slice(0,3);for(const spot of nearest)assert.ok(route(graph,spot,stall.door,'walk'),stall.id+' from '+spot.id);
  const fd=Math.min(...FISHING_SPOTS.map(row=>dist(stall,row))),kd=Math.min(...KITE_SPOTS.map(row=>dist(stall,row)));assert.equal(stall.signKey,fd<=120&&kd<=120?'sign_both':fd<kd?'sign_fish':'sign_kite');
  assert.ok([...stall.vi].length<=24);assert.ok([...stall.en].length<=30);assert.ok([...stall.placeVi].length<=32);
 }
 const distances=spots.map(spot=>Math.min(...[MARKET,...GEAR_STALLS].map(shop=>dist(spot,shop)))).sort((a,b)=>a-b);assert.ok(distances[Math.ceil(distances.length*.9)-1]<=600);assert.ok(distances.at(-1)<=850);
 const result=spawnSync(process.execPath,['tools/gen_gear_shops.mjs','--check'],{cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:120000});assert.equal(result.status,0,result.stderr);
});
test('ACTGEAR1 all visible stalls use three draws, satisfy tier geometry budgets and dispose exactly once',async t=>{
 const THREE=await import('../lib/three.module.js'),{createGearStalls}=await import('../js/hobby/gear_stall.js');
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');t.after(()=>{if(original)Object.defineProperty(globalThis,'document',original);else delete globalThis.document;});
 const painted=[],canvases=[];globalThis.document={createElement(){const canvas={width:0,height:0,getContext:()=>({fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillText:text=>painted.push(text)})};canvases.push(canvas);return canvas;}};
 for(const tier of [0,3]){
  const scene=new THREE.Scene(),stalls=GEAR_STALLS.map((row,i)=>({...row,x:i*2,z:0})),prop=createGearStalls({scene,surfaceY:()=>2},stalls,{tier});
  prop.update(0,0);assert.equal(scene.children.length,3);assert.equal(prop.stats().visible,9);assert.equal(prop.stats().drawCalls,3);assert.ok(prop.stats().trianglesPerStall<=(tier===0?900:2500));
  assert.equal(scene.children[0].castShadow,tier>=2);for(const mesh of scene.children){assert.equal(mesh.count,9);assert.equal(mesh.userData.dyn,true);}
  const {autoRegisterInstances,instanceCullStats}=await import('../js/instcull.js');const before=instanceCullStats().groups;autoRegisterInstances(scene);assert.equal(instanceCullStats().groups,before,'the static culler must not capture a mutable stall batch');
  const resources=new Set(scene.children.flatMap(mesh=>[mesh.geometry,mesh.material,mesh.material.map].filter(Boolean))),disposed=new Map();for(const resource of resources)resource.addEventListener('dispose',()=>disposed.set(resource,(disposed.get(resource)||0)+1));
  prop.dispose();prop.dispose();assert.equal(scene.children.length,0);assert.equal(disposed.size,resources.size);for(const count of disposed.values())assert.equal(count,1);
 }
 assert.deepEqual(painted,['ĐỒ CÂU','DIỀU','ĐỒ CÂU · DIỀU','ĐỒ CÂU','DIỀU','ĐỒ CÂU · DIỀU']);assert.deepEqual(canvases.map(c=>[c.width,c.height]),[[256,128],[64,64],[512,256],[128,128]]);
 const source=fs.readFileSync(new URL('../js/hobby/gear_stall.js',import.meta.url),'utf8'),frame=source.slice(source.indexOf(' function update('),source.indexOf(' // @endframe',source.indexOf(' function update(')));
 assert.doesNotMatch(frame,/\bnew\b|\.map\(|\.filter\(/);assert.doesNotMatch(source,/\.fillText\(|\.strokeText\(/);assert.match(source,/drawUiText\(ctx,contentText\(words,variants\[i\],'vi'\)/);
});
