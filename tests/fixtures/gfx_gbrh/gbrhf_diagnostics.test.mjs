await import('../../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildStreetVisuals}=await import('../../../js/gfx/street/render.js');
const {budgetFor}=await import('../../../js/gfx/budget.js');
const {empty,rendererDouble,libraryDouble}=await import('../gfx_xb5b6/scene.mjs');

test('GBRhF an explicit camera admits real backing and preserves in-radius overflow diagnostics',async()=>{
 const plan=empty('T1'),limit=budgetFor('T1').gfx2TexMiB*1048576;
 for(const [cell,x,segments]of [['0:0',24,2],['3:0',924,170000]]){
  const pts=[];for(let i=0;i<=segments;i++)pts.push(x+10*i/segments,7,24);
  plan.wires.push({id:'wire/'+cell,cell,kind:'span',d:.02,pts});
 }
 const camera={position:{x:24,y:4,z:24}},shared=libraryDouble('T1');
 const api=buildStreetVisuals(plan,{renderer:rendererDouble(),...shared,camera,registerWarm:()=>()=>{}});
 try{
  await api.ready;
  const initial=api.frameStats();
  assert.equal(initial.failure,null);assert.equal(initial.residency.cells,1);
  assert.ok(initial.resources.owners.wires.geometryBytes>0);
  assert.ok(initial.resources.cpuBackingBytes+initial.resources.sharedCpuBackingBytes<=.85*limit);
  assert.equal(api.meshes.filter(m=>m.name.includes('wire_')).length,1);
  assert.throws(()=>api.update({position:{x:924,y:4,z:24}}),error=>{
   assert.equal(error.message,'Street dressing resident resources exceed whole-profile budget');
   assert.equal(error.resources.admission.fits,false);
   assert.equal(error.resources.complete,true);
   assert.ok(error.resources.cpuBackingBytes+error.resources.sharedCpuBackingBytes<=limit);
   return true;
  });
  assert.equal(api.frameStats().failure.phase,'update');
  assert.equal(api.meshes.length,0);
 }finally{api.dispose();}
});
