await import('./net/register.mjs');
if(process.env.HVTTURN2_BASE==='1'){const {register}=await import('node:module');register('../tools/qa/hvtturn/base_loader.mjs',import.meta.url);}
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {prepare}=await import('../tools/qa/hvtturn/audit.mjs');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const {buildHvtTurnaround}=await production('js/lm/cau_hoang_van_thu_turnaround.js');
const {mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
const {emit}=await production('js/gamehooks.js');
test('HVTTURN2: slab joins exact visible edges without overlapping either ribbon; car turning room',async()=>{
 const f=await prepare(),{plan}=f;
 for(let z=plan.north;z<=plan.south;z+=.2){const s=plan.section(z);assert.ok(s.gapLeft>=s.west+plan.west.w/2-.02&&s.gapRight<=s.east-plan.east.w/2+.02,'no old half-metre overlap');for(let x=s.gapLeft;x<s.gapRight;x+=.1)assert.ok(Math.abs(f.world.decks.yAt(x,z,s.y)-s.y)<.02,'same supported slab through both seams');}
 const s=plan.section(plan.turn),minRadius=2.6/Math.tan(.41);assert.ok((s.right-s.left)/2-2.35-.42>minRadius+1);
 const scene=new f.T.Scene(),result=buildHvtTurnaround(scene,plan,new f.T.MeshLambertMaterial(),{THREE:f.T,mergeGeometries});
 const road=scene.getObjectByName('hvt1_turnaround_road').geometry.attributes.position;
 for(let i=0;i<road.count;i++){const s=plan.section(road.getZ(i));assert.ok(road.getX(i)>=s.gapLeft-1e-5&&road.getX(i)<=s.gapRight+1e-5,'no doubled asphalt');}
 assert.ok(result.triangles<2200);
});
test('HVTTURN2: 80 m advance sign and two parapet lamps switch on only at night',async()=>{
 const f=await prepare(),scene=new f.T.Scene();buildHvtTurnaround(scene,f.plan,new f.T.MeshLambertMaterial(),{THREE:f.T,mergeGeometries});
 assert.ok(scene.getObjectByName('hvtturn2_advance_sign'));const lamps=['left','right'].map(k=>scene.getObjectByName('hvtturn2_lamp_'+k));assert.ok(lamps.every(Boolean));
 const ctx={scene,world:f.world,dayNight:{hours:10}};emit('frame',.016,0,ctx);assert.ok(lamps.every(l=>l.intensity===0));ctx.dayNight.hours=19.5;emit('frame',.016,0,ctx);assert.ok(lamps.every(l=>l.intensity>0&&l.visible));ctx.pState={pos:{x:0,y:2,z:0}};emit('frame',.016,0,ctx);assert.ok(lamps.every(l=>!l.visible),'no extra point-light shader cost outside this bridge zone');
});
test('HVTTURN2: generic bridge renderer/height resolver, NPC graph, vehicle physics and main remain pinned',()=>{
 for(const file of ['js/hvt_turnaround.js','js/bridges.js','js/main.js','js/vehicles.js','js/mapdata.js','content/cityx/traffic.json.gz']){
 const base=execFileSync('git',['show','32ef7417e4f04e4e05337fb98557b674cb937056:'+file],{timeout:30000,maxBuffer:32<<20});assert.deepEqual(readFileSync(new URL('../'+file,import.meta.url)),base,file);
 }
 assert.equal(readFileSync(new URL('../js/main.js',import.meta.url),'utf8').trimEnd().split('\n').length,1798);
});
