await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildStreetVisuals}=await import('../js/gfx/street/render.js');
const {buildWireMeshes}=await import('../js/gfx/street/meshes.js');
const {budgetFor}=await import('../js/gfx/budget.js');
const {deferred,recording}=await import('./fixtures/gfx_xb5b7/recording.mjs');
const message='Street dressing resident resources exceed whole-profile budget';
const limit=budgetFor('T1').gfx2TexMiB*1048576;
const {empty,sign,item,rendererDouble,libraryDouble}=await import('./fixtures/gfx_xb5b6/scene.mjs');
const THREE=await import('three');
const camera=(cell=0)=>({position:{x:cell*900+24,y:4,z:24}});
function planFor({cells=64,segments=2800,signs=8,spacing=900}={}){
 const plan=empty('T1');
 for(let i=0;i<cells;i++){
  const x=i*spacing+24,cell=Math.floor(x/300)+':0',pts=[];
  for(let j=0;j<=segments;j++)pts.push(x+10*j/segments,7-Math.sin(j/segments*Math.PI),24);
  plan.wires.push({id:'wire/'+i,kind:'span',cell,d:.02,pts});
  for(let j=0;j<signs;j++)plan.signs.push({...sign('lightbox',x+j,5,24),id:'sign/'+i+'/'+j,cell});
 }
 return plan;
}
function environment({upload,fontGate}={}){
 const renderer=rendererDouble(),shared=libraryDouble('T1'),record=recording({upload,fontGate}),entries=new Set();
 return {renderer,record,shared,entries,options:{renderer,...shared,signs:{...record.options,autoSchedule:true},
  registerWarm(entry){entries.add(entry);return ()=>entries.delete(entry);}}};
}
const turn=()=>new Promise(resolve=>setTimeout(resolve,1));
async function settled(api,view=camera()){
 const end=Date.now()+10000;
 while(Date.now()<end){
  api.update(view);const s=api.frameStats();if(s.failure)throw Error(s.failure.message);
  if(s.ready&&s.residency&&s.residency.pendingCells===0&&s.residency.pendingPages===0)return s;
  await turn();
 }
 throw Error('Fixture residency did not settle');
}
function measuredGeometry(meshes){
 return meshes.reduce((n,m)=>n+Object.values(m.geometry.attributes).reduce((a,b)=>a+b.array.byteLength,0)+(m.geometry.index?.array.byteLength??0)+(m.instanceMatrix?.array.byteLength??0),0);
}
function perspective(cell=0){const c=new THREE.PerspectiveCamera();c.position.set(cell*900+24,4,24);c.lookAt(cell*900+50,4,24);return c;}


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

test('GBRh T2M packs a fitting in-radius set into the actual bounded atlas capacity',async()=>{
 const plan=planFor({cells:1,segments:2,signs:160});plan.profile='T2M';
 const renderer=rendererDouble(),shared=libraryDouble('T2M'),record=recording();
 const api=buildStreetVisuals(plan,{renderer,...shared,camera:camera(),signs:{...record.options,autoSchedule:true},registerWarm:()=>()=>{}});
 let failure=null;
 try{
  try{await api.ready;}catch(error){failure=error.message;}
  assert.equal(failure,null);const s=await settled(api),L=budgetFor('T2M').gfx2TexMiB*1048576;
  assert.equal(s.diagnostics.signs.readyIds,160);assert.equal(s.diagnostics.signs.planned,160);
  assert.ok(s.diagnostics.signs.pinned<320,'far residents do not pin unused near ink');
  assert.ok(s.resources.fits);assert.ok(s.resources.textureBytes<=.85*L);assert.ok(s.resources.cpuBackingBytes<=.85*L);
  assert.equal(s.residency.pendingPages,0);
  const moved=await settled(api,{position:{x:100,y:4,z:24}});assert.ok(moved.diagnostics.signs.near>0);assert.equal(moved.diagnostics.signs.readyIds,160);
 }finally{api.dispose();}
});

test('GBRh measured whole-world dressing overage uses the same resident-cell lifecycle',async()=>{
 const plan=empty('T1');
 for(let i=0;i<64;i++)for(let j=0;j<40;j++)plan.seats.push(item('table_low_blue',j,{id:'seat/'+i+'/'+j,pass:5,cell:i*3+':0',pose:{x:i*900+24+j*.1,y:2,z:24,yaw:.31}}));
 const e=environment(),api=buildStreetVisuals(plan,{...e.options,camera:camera()});let failure=null;
 try{
  try{await api.ready;}catch(error){failure=error.message;}
  assert.equal(failure,null);
  let previous=[];
  for(const cell of [0,1,2,4]){
   const s=await settled(api,camera(cell));assert.ok(s.resources.fits);assert.ok(s.resources.cpuBackingBytes<=.85*limit);
   assert.equal(s.resources.owners.dressing.batches.length,1);assert.ok(s.perPass[5].visible>0);
   assert.equal(s.residency.cpuBytes,s.resources.owners.dressing.geometryBytes);
   assert.equal(s.resources.geometryBytes,measuredGeometry(api.meshes));
   for(const mesh of previous)assert.equal(Object.keys(mesh.geometry.attributes).length,0);
   previous=[...api.meshes];
  }
 }finally{api.dispose();}
});

test('GBRh an over-capacity orthographic view rejects before allocating its pages',async()=>{
 const e=environment(),api=buildStreetVisuals(planFor({cells:8,segments:2,signs:128}),{...e.options,camera:{...camera(),isOrthographicCamera:true}});
 try{
  await assert.rejects(api.ready,error=>{
   assert.equal(error.message,message);assert.equal(error.resources.admission.fits,false);
   assert.equal(error.resources.limitBytes,limit);assert.equal(error.resources.owners.signs.pages,0);
   assert.equal(error.resources.geometryBytes,0);return true;
  });
  assert.equal(e.record.canvases.length,0,'rejected demand never allocates an atlas');
 }finally{api.dispose();}
});

test('GBRh resident wire cells preserve the global coil and tangle lead choice',async()=>{
 const plan=empty('T3');plan.items=[{id:'p',kind:'pole',pass:1,item:'pole_round_85',cell:'1:0',x:300,y:2,z:24,yaw:0}];
 plan.wires=[{id:'a',kind:'coil',pole:'p',cell:'0:0',d:.02,pts:[299.8,7,24,299.9,7,24]},
  {id:'b',kind:'tangle',pole:'p',cell:'1:0',d:.02,pts:[300.1,7,24,300.2,7,24]}];
 const expected=buildWireMeshes(plan);
 try{for(const x of [300,550.15]){
  const api=buildStreetVisuals(plan,{renderer:rendererDouble(),...libraryDouble('T3'),camera:{position:{x,y:4,z:24}},registerWarm:()=>()=>{}});
  try{
   await api.ready;
   const wires=api.meshes.filter(m=>expected.some(row=>row.mesh.name===m.name));assert.equal(wires.length,x===300?2:1);
   for(const mesh of wires){
    const row=expected.find(r=>r.mesh.name===mesh.name);assert.ok(row);
    for(const [name,a]of Object.entries(row.mesh.geometry.attributes))assert.deepEqual(mesh.geometry.attributes[name].array,a.array,row.cell+' '+name);
    assert.deepEqual(mesh.geometry.boundingBox,row.mesh.geometry.boundingBox);
   }
  }finally{api.dispose();}
 }}finally{for(const row of expected)row.mesh.geometry.dispose();}
});
