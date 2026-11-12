await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildStreetVisuals}=await import('../js/gfx/street/render.js');
const {budgetFor}=await import('../js/gfx/budget.js');
const {deferred}=await import('./fixtures/gfx_xb5b7/recording.mjs');
const {planFor,environment,camera,turn,settled,measuredGeometry}=await import('./fixtures/gfx_gbrh/scene.mjs');
const message='Street dressing resident resources exceed whole-profile budget';
const limit=budgetFor('T1').gfx2TexMiB*1048576;

test('GBRh all-world overage activates a fitting camera set and evicts across three cells',async()=>{
 const plan=planFor(),e=environment(),api=buildStreetVisuals(plan,{...e.options,camera:camera()});let failure=null;
 try{
  try{await api.ready;}catch(error){failure=error.message;}
  assert.equal(failure,null);
  let stats=await settled(api),previous=stats.residency;
  assert.ok(plan.wires.reduce((n,w)=>n+(w.pts.length/3-1)*6*13*4,0)>limit);
  for(const cell of [0,1,2,4]){
   const old=api.meshes.filter(m=>m.name.includes('wire')&&m.geometry.attributes.position?.count>0);
   stats=await settled(api,camera(cell));
   assert.equal(stats.failure,null);assert.equal(stats.resources.fits,true);
   assert.ok(stats.resources.textureBytes+stats.resources.sharedTextureBytes<=.85*limit);
   assert.ok(stats.resources.cpuBackingBytes+stats.resources.sharedCpuBackingBytes<=.85*limit);
   assert.equal(stats.resources.geometryBytes,measuredGeometry(api.meshes)+stats.resources.owners.signs.sourceBufferBytes);
   assert.equal(stats.residency.textureBytes,stats.resources.owners.signs.textureBytes);
   assert.equal(stats.residency.cpuBytes,stats.resources.owners.wires.geometryBytes+stats.resources.owners.signs.cpuBackingBytes);
   if(cell){
    assert.ok(stats.residency.admitted>previous.admitted);assert.ok(stats.residency.evicted>previous.evicted);
    for(const mesh of old){assert.equal(mesh.parent,null);assert.equal(Object.keys(mesh.geometry.attributes).length,0,'eviction drops CPU arrays');}
   }
   assert.equal(stats.residency.pendingCells,0);assert.equal(stats.residency.pendingPages,0);
   assert.ok(stats.residency.peakCpuBytes>=stats.residency.cpuBytes);previous=stats.residency;
  }
 }finally{api.dispose();}
 assert.equal(e.entries.size,0);assert.equal(e.record.warm.size,0);
 assert.ok(e.record.canvases.every(c=>c.width===0&&c.height===0));
});

test('GBRh pending ink uses the lettered material and readiness waits for upload',async()=>{
 const gate=deferred(),e=environment({upload:()=>gate.promise}),plan=planFor({cells:2,segments:2}),api=buildStreetVisuals(plan,{...e.options,camera:camera()});
 try{
  let ready=false;const activation=api.ready.then(()=>{ready=true;});
  for(let i=0;i<200&&!api.frameStats().residency?.pendingPages;i++)await turn();
  const pending=api.frameStats();assert.ok(pending.residency.pendingPages>0);assert.ok(pending.residency.pendingCells>0);assert.equal(ready,false);
  const faces=api.meshes.filter(m=>m.name.startsWith('street-sign-faces-'));
  assert.ok(faces.length>0,'placeholder has a real face');
  const materials=faces.map(m=>m.material),keys=materials.map(m=>m.customProgramCacheKey());
  gate.resolve();await activation;const s=await settled(api);
  assert.equal(s.residency.pendingPages,0);assert.equal(s.diagnostics.signs.readyIds,plan.signs.length/2);
  assert.deepEqual(api.meshes.filter(m=>m.name.startsWith('street-sign-faces-')).map(m=>m.material),materials);
  assert.deepEqual(materials.map(m=>m.customProgramCacheKey()),keys);
 }finally{gate.resolve();api.dispose();}
});

test('GBRh no camera admits nothing; churn and restore keep a warmed current set',async()=>{
 const e=environment(),api=buildStreetVisuals(planFor({cells:6,segments:2}),e.options);
 try{
  await api.ready;assert.equal(api.frameStats().residency.cells,0);
  const initialVariants=[...e.entries].map(e=>e.material.customProgramCacheKey());
  assert.ok(initialVariants.some(k=>k.includes('lettering')));assert.ok([...e.entries].some(e=>e.material.name==='gfx_street_wires'));
  const keys=new Set(initialVariants);
  for(const cell of [0,1,2,4]){
   await settled(api,camera(cell));
   for(const mesh of api.meshes)assert.ok(keys.has(mesh.material.customProgramCacheKey()),'every churn variant registered at activation');
  }
  const before=api.frameStats(),painted=e.record.draws.length;
  api.contextLost();assert.equal(api.frameStats().resources.cpuBackingBytes,0);
  await api.restore();const after=await settled(api,camera(4));
  assert.equal(after.residency.cells,before.residency.cells);
  assert.equal(after.resources.textureBytes,before.resources.textureBytes);
  assert.equal(after.diagnostics.signs.planned,8);
  assert.ok(e.record.draws.length>painted);
 }finally{api.dispose();}
});

test('GBRh in-radius demand over the unchanged limit preserves the exact resident error',async()=>{
 const e=environment(),api=buildStreetVisuals(planFor({cells:1,segments:170000,signs:1}),{...e.options,camera:camera()});
 try{await assert.rejects(api.ready,error=>{assert.equal(error.message,message);assert.ok(error.resources);return true;});}
 finally{api.dispose();}
});
