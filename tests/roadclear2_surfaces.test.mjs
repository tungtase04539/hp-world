await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {fullWorld}=await import('../tools/qa/centralstrip/world_fixture.mjs');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const {auditSurfaces}=await import('../tools/qa/roadclear/roadclear2_surfaces.mjs');
const {groundHeightNoDeck}=await production('js/terrain.js');
const log=console.log;console.log=()=>{};console.warn=()=>{};
const f=await fullWorld(),result=auditSurfaces(f,{groundHeight:groundHeightNoDeck});
const groups=[['roadnet and strip sidewalks',/^(sidewalk_|centralstrip_paving)/],['stone park plazas',/^garden_lawn$/],['lake promenade',/^lake_promenade$/],['registered authored aprons',/^general_.*_(yard|joint|patch|drive)$/]];
for(const [name,pattern]of groups)test('ROADCLEAR2: zero rendered carriageway overlap for '+name+' at 0.15 m',()=>{
 const checked=result.inventory.filter(r=>pattern.test(r.mesh)),bad=result.offenders.filter(r=>pattern.test(r.mesh));
 assert.ok(checked.length,'the real producer emitted surfaces');
 assert.ok(checked.every(r=>r.maxIntersectionArea<=.05),'no thin intersection larger than 0.05 m² can hide between raster centres');
 log('ROADCLEAR2_PAVING '+JSON.stringify({tier:+(process.env.HP_TIER||3),name,meshes:checked.length,offenders:bad.length,area:bad.reduce((s,r)=>s+r.area,0),first:bad.slice(0,4)}));
 assert.deepEqual(bad,[]);
});
