await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {fullWorld}=await import('../tools/qa/centralstrip/world_fixture.mjs');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const {auditSurfaces,ZERO_GROUPS,LEGIT_GROUPS,OPEN_GROUPS,classify}=await import('../tools/qa/roadclear/roadclear2_surfaces.mjs');
const {groundHeightNoDeck}=await production('js/terrain.js');
const log=console.log;console.log=()=>{};console.warn=()=>{};
const f=await fullWorld(),result=auditSurfaces(f,{groundHeight:groundHeightNoDeck});
const tier=+(process.env.HP_TIER||3),sum=rows=>rows.reduce((s,r)=>s+r.area,0);
// Every emitted upward ground face of the whole built city is rasterised at 0.15 m against the rendered
// carriageway triangles (kerb to kerb). A connected patch > 0.05 m² is one offender.
for(const [name,pattern]of ZERO_GROUPS)test('ROADCLEAR2: zero rendered carriageway overlap for '+name+' at 0.15 m',()=>{
 const checked=result.inventory.filter(r=>pattern.test(r.mesh)),bad=result.offenders.filter(r=>pattern.test(r.mesh));
 assert.ok(checked.length,'the real producer emitted surfaces');
 assert.ok(checked.every(r=>r.maxIntersectionArea<=.05),'no thin intersection larger than 0.05 m² can hide between raster centres');
 log('ROADCLEAR2_PAVING '+JSON.stringify({tier,name,meshes:checked.length,offenders:bad.length,area:sum(bad),first:bad.slice(0,4)}));
 assert.deepEqual(bad,[]);
});
test('ROADCLEAR2: every remaining surface on a carriageway is a named rail or median, or a pinned open item',()=>{
 const unknown=result.offenders.filter(r=>classify(r.mesh).kind==='unclassified');
 log('ROADCLEAR2_UNCLASSIFIED '+JSON.stringify({tier,offenders:unknown.length,area:sum(unknown),first:unknown.slice(0,6)}));
 assert.deepEqual(unknown,[],'a new producer put a ground surface on a carriageway');
 for(const [name,pattern]of LEGIT_GROUPS){
  const rows=result.offenders.filter(r=>pattern.test(r.mesh));
  assert.ok(result.inventory.some(r=>pattern.test(r.mesh)),name+' is still emitted under its reviewed mesh name');
  log('ROADCLEAR2_LEGIT '+JSON.stringify({tier,name,patches:rows.length,area:sum(rows)}));
 }
 // Open items are NOT accepted as clean: they are counted in the report and may only shrink.
 for(const [name,pattern,maxPatches,maxArea]of OPEN_GROUPS){
  const rows=result.offenders.filter(r=>pattern.test(r.mesh));
  log('ROADCLEAR2_OPEN '+JSON.stringify({tier,name,patches:rows.length,area:sum(rows),maxPatches,maxArea}));
  assert.ok(rows.length<=maxPatches&&sum(rows)<=maxArea,name+' grew: '+rows.length+' patches, '+sum(rows).toFixed(2)+' m²');
 }
});
