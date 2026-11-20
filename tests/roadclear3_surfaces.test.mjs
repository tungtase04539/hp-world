await import('./net/register.mjs');
// Optional base control: git show 'ff5fc93b148387af7e0b5af52a9be27516d7a7b7:js/lm/lachtray_exterior.js' (bounded loader; E10 CENSUS_ALLOW).
if(process.env.ROADCLEAR3_BASE==='1')await import('../tools/qa/roadclear/roadclear3_base_register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {fullWorld}=await import('../tools/qa/centralstrip/world_fixture.mjs');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const {auditSurfaces}=await import('../tools/qa/roadclear/roadclear2_surfaces.mjs');
const log=console.log;console.log=console.info=console.warn=()=>{};
const f=await fullWorld(),{groundHeightNoDeck}=await production('js/terrain.js');
const painted=new Set(),info=f.world.lmProc.built.hoanbien;
for(const p of info.parts.filter(p=>p.id==='paint_bicycle'||p.id==='paint_arrow'))for(const r of p.ranges){
 assert.equal(r.key,'flat|core');for(let i=r.from;i<r.to;i+=3)painted.add(i/3);
}
let retainedPaint=0,landmarkOverlap=0;
const result=auditSurfaces(f,{groundHeight:groundHeightNoDeck,includeTriangle(mesh,triangle){
 if(mesh.name==='lmp_hoanbien_flat'&&painted.has(triangle)){retainedPaint++;return false;}return true;
},onIntersection(mesh,triangle,area){if(/^lmp_(svd_lachtray|hoanbien)_/.test(mesh.name))landmarkOverlap+=area;}});
test('ROADCLEAR3: zero landmark paving patches after the async pipeline, at both supported detail tiers',()=>{
 const rows=result.offenders.filter(r=>/^lmp_(svd_lachtray|hoanbien)_/.test(r.mesh));
 log('ROADCLEAR3_APRONS '+JSON.stringify({tier:+(process.env.HP_TIER||3),patches:rows.length,area:rows.reduce((n,r)=>n+r.area,0),rows}));
 assert.deepEqual(rows,[]);
 assert.equal(landmarkOverlap,0,'no sub-grid kerb sliver is hidden by the patch threshold');
});
test('ROADCLEAR3: keep the independently identified bicycle and arrow paint and the landmark collision plan',()=>{
 assert.equal(info.roadChecks.filter(r=>r.paint).length,2);assert.ok(retainedPaint>=40,'both real marking meshes are inspected');
 assert.equal(f.world.lmProc.built.svd_lachtray.solids,12,'service kerbs add no collision footprint');
 assert.equal(f.world.lmProc.built.svd_lachtray.tris,+(process.env.HP_TIER||3)===3?14725:3413,'only the producer kerb splits add 10 / 4 triangles to the immutable base');
 for(const row of info.roadChecks.filter(r=>r.paint)){
  assert.ok(row.surface>.05&&row.surface<.2,'paint is supported by the live carriageway');
  assert.ok(Math.abs(row.paintY-(2+row.surface+.009))<1e-6,'paint is only 9 mm above asphalt');
 }
});
test('ROADCLEAR3: a09 and a12 clipped junction fragments have asphalt geometry and matching surface queries',()=>{
 const meshes=[];f.scene.updateMatrixWorld(true);f.scene.traverse(m=>{if(/^(roads|sidewalk)_/.test(m.name))meshes.push(m);});
 const ray=new f.T.Raycaster(),down=new f.T.Vector3(0,-1,0);
 // Physical witnesses recovered from the pre-fix triangles, not camera pixels.
 for(const [name,x,z] of [['a09',-1739.269745,-483.470421],['a12',1398.859818,-442.158893]]){
  ray.set(new f.T.Vector3(x,10,z),down);const hit=ray.intersectObjects(meshes,false)[0];
  assert.ok(hit?.object.name.startsWith('roads_'),name+' has visible asphalt, not a raised sidewalk fragment');
  const offset=f.world.roadNet.surfaceAt(x,z);
  assert.ok(offset>.05&&offset<.2,name+' is also a carriageway to all spawners');
  assert.ok(Math.abs(hit.point.y-groundHeightNoDeck(x,z)-offset)<.002,name+' visual and query heights agree');
 }
});
test('ROADCLEAR3: the new carriageway changes road coverage, while the open riverbank plinth geometry is identical',async()=>{
 const {readFileSync}=await import('node:fs'),{roadclear3MarkingHash}=await import('../tools/qa/roadclear/roadclear3_provenance.mjs');
 const pins=JSON.parse(readFileSync(new URL('../tools/qa/roadclear/roadclear3_marking_pins.json',import.meta.url),'utf8'));
 assert.equal(pins.quantisation,1e-5);assert.equal(pins.base.plinth,pins.head.plinth);
 assert.equal(roadclear3MarkingHash(f.scene,/^riverbank_plinth$/,['position','normal','uv','index']),pins.base.plinth);
 assert.equal(roadclear3MarkingHash(f.scene),pins.head.roads,'all road buffers retain the reviewed 1e-5 identity');
});
