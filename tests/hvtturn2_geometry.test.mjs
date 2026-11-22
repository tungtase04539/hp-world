await import('./net/register.mjs');
if(process.env.HVTTURN2_BASE==='1'){const {register}=await import('node:module');register('../tools/qa/hvtturn/base_loader.mjs',import.meta.url);}
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {beforeHvtlamp}=await import('./hvtlamp1_oracles.mjs');
const {beforeStaircam1}=await import('./staircam1_oracles.mjs');
const {beforeSPAWN1}=await import('./spawn1_oracles.mjs'); // SPAWN1: undo the reviewed line 408 before existing provenance.
const {beforeDriveVehicles}=await import('../tools/qa/drive2/vehicles_delta.mjs');
const {prepare}=await import('../tools/qa/hvtturn/audit.mjs');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const {buildHvtTurnaround}=await production('js/lm/cau_hoang_van_thu_turnaround.js');
const {mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
const {emit}=await production('js/gamehooks.js');
test('HVTTURN2: slab joins exact visible edges without overlapping either ribbon; car turning room',async()=>{
 const f=await prepare(),{plan}=f;
 for(let z=plan.north;z<=plan.south;z+=.2){const s=plan.section(z);assert.ok(s.slabLeft>=s.west+plan.west.w/2-.44&&s.slabRight<=s.east-plan.east.w/2+.44,'replace exactly the removed 42 cm kerbs, without the old extra overlap');for(let x=s.slabLeft;x<s.slabRight;x+=.1)assert.ok(Math.abs(f.world.decks.yAt(x,z,s.y)-s.y)<.02,'same supported slab through both seams');}
 const s=plan.section(plan.turn),minRadius=2.6/Math.tan(.41);assert.ok((s.right-s.left)/2-2.35-.42>minRadius+1);
 const scene=new f.T.Scene(),result=buildHvtTurnaround(scene,plan,new f.T.MeshLambertMaterial(),{THREE:f.T,mergeGeometries});
 const road=scene.getObjectByName('hvt1_turnaround_road').geometry.attributes.position;
 for(let i=0;i<road.count;i++){const z=road.getZ(i);if(z>plan.south)continue;const s=plan.section(z);assert.ok(road.getX(i)>=s.slabLeft-1e-5&&road.getX(i)<=s.slabRight+1e-5,'no doubled asphalt');}
 assert.ok(result.triangles<2200);
});
test('HVTTURN2: actual rendered triangles cover each former kerb footprint exactly once',async()=>{
 const f=await prepare(),{buildBridges}=await production('js/bridges.js'),terrain=await production('js/terrain.js'),{BRIDGE_WAYS}=await production('js/mapdata.js');
 const scene=new f.T.Scene();buildBridges(scene,{ways:BRIDGE_WAYS,groundHeightNoDeck:terrain.groundHeightNoDeck,isWater:terrain.isWater,hw:()=>5.5,LAND_H:2});
 // Raycast emitted triangles, independently of the height/collision section helper.
 const surfaces=['bridge_group_deck','hvt1_turnaround_road'].map(name=>scene.getObjectByName(name));scene.updateMatrixWorld(true);
 const ray=new f.T.Raycaster(),down=new f.T.Vector3(0,-1,0);let samples=0;
 for(let z=f.plan.north+.371;z<f.plan.south-.2;z+=1.337){const s=f.plan.section(z);for(const centre of [s.west+f.plan.west.w/2,s.east-f.plan.east.w/2])for(const dx of [-.61,-.46,-.31,-.13,.17,.33,.46,.59]){
  ray.set(new f.T.Vector3(centre+dx,s.y+3,z),down);const hits=ray.intersectObjects(surfaces,false).filter(h=>Math.abs(h.point.y-s.y)<.04);
  assert.equal(hits.length,1,'one flush asphalt surface at '+[centre+dx,z]);samples++;
 }}
 assert.ok(samples>300);console.log('HVTTURN2_ASPHALT_SEAMS '+samples);
 // HVTTURN2: independently raycast every added skew-junction fill triangle.
 const fills=f.plan.joinTriangles??[];assert.ok(fills.length>0);let joinSamples=0;
 for(const tri of fills){const x=tri.reduce((n,p)=>n+p[0],0)/3,z=tri.reduce((n,p)=>n+p[2],0)/3,y=tri.reduce((n,p)=>n+p[1],0)/3;ray.set(new f.T.Vector3(x,y+2,z),down);const hits=ray.intersectObjects(surfaces,false).filter(h=>Math.abs(h.point.y-y)<.05);assert.equal(hits.length,1,'one visible join surface at '+[x,z]);assert.ok(Math.abs(f.world.decks.yAt(x,z,y)-y)<.05);joinSamples++;}
 console.log('HVTTURN2_JOIN_TRIANGLES '+joinSamples);
});
test('HVTTURN2: 80 m advance sign and two parapet lamps switch on only at night',async()=>{
 const f=await prepare(),scene=new f.T.Scene();buildHvtTurnaround(scene,f.plan,new f.T.MeshLambertMaterial(),{THREE:f.T,mergeGeometries});
 assert.ok(scene.getObjectByName('hvtturn2_advance_sign'));const lamps=['left','right'].map(k=>scene.getObjectByName('hvtturn2_lamp_'+k));assert.ok(lamps.every(Boolean));
 const ctx={scene,world:f.world,dayNight:{hours:10}};emit('frame',.016,0,ctx);assert.ok(lamps.every(l=>l.intensity===0));ctx.dayNight.hours=19.5;emit('frame',.016,0,ctx);assert.ok(lamps.every(l=>l.intensity>0&&l.visible));ctx.pState={pos:{x:0,y:2,z:0}};emit('frame',.016,0,ctx);assert.ok(lamps.every(l=>!l.visible),'no extra point-light shader cost outside this bridge zone');
});
test('HVTTURN2: generic bridge renderer/height resolver, NPC graph, vehicle physics and main remain pinned',()=>{
 for(const file of ['js/hvt_turnaround.js','js/bridges.js','js/main.js','js/vehicles.js','js/mapdata.js','content/cityx/traffic.json.gz']){
 const base=execFileSync('git',['show','32ef7417e4f04e4e05337fb98557b674cb937056:'+file],{timeout:30000,maxBuffer:32<<20});
 // lô 3 (20/11): js/bridges.js also carries HVTLAMP1R's lamp plan (deck/ramp/parapet geometry untouched: tests/hvtlamp1_provenance).
 // Strip exactly those recorded hunks and require the pinned base bytes underneath.
 if(file==='js/bridges.js'){assert.equal(beforeHvtlamp(readFileSync(new URL('../'+file,import.meta.url),'utf8'),file),base.toString('utf8'),file);continue;}
 // lô 4 (20/11): js/main.js also carries STAIRCAM1's one in-place camera line (tools/qa/staircam/provenance.json,
 // tests/staircam1_provenance). Undo exactly that reviewed block and require the pinned base bytes underneath.
 if(file==='js/main.js'){assert.equal(beforeStaircam1(beforeSPAWN1(readFileSync(new URL('../'+file,import.meta.url),'utf8'),file),file),base.toString('utf8'),file);continue;}
 if(file==='js/vehicles.js'){assert.equal(beforeDriveVehicles(readFileSync(new URL('../'+file,import.meta.url),'utf8')),base.toString('utf8'),file);continue;}
 assert.deepEqual(readFileSync(new URL('../'+file,import.meta.url)),base,file);
 }
 assert.equal(readFileSync(new URL('../js/main.js',import.meta.url),'utf8').trimEnd().split('\n').length,1798);
});
