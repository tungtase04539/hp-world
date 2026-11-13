await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildStreetDressing}=await import('../js/gfx/street/index.js');
const {buildStreetVisuals}=await import('../js/gfx/street/render.js');
const {registerWarm}=await import('../js/gfx/warmup.js');
const {input}=await import('./fixtures/gfx_xb5b8/integration.mjs');
const {deferred,recording}=await import('./fixtures/gfx_xb5b7/recording.mjs');
const THREE=await import('three');
const {empty,sign,rendererDouble,libraryDouble}=await import('./fixtures/gfx_xb5b6/scene.mjs');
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


test('GBRh cell bounds preserve the radius, hysteresis, deterministic admission and LRU eviction',async()=>{
 const {existsSync}=await import('node:fs'),url=new URL('../js/gfx/street/residency.js',import.meta.url);
 const {createStreetResidency}=existsSync(url)?await import(url.href):{};assert.equal(typeof createStreetResidency,'function');
 const events=[],cells=[{id:'b',bounds:[100,0,110,1]},{id:'a',bounds:[-110,0,-100,1]},{id:'c',bounds:[300,0,310,1]}].map(c=>({...c,rows:[]}));
 const api=createStreetResidency({categories:{wires:{cells,radius:100}},onAdmit:(k,c)=>events.push('+'+c.id),onEvict:(k,c)=>events.push('-'+c.id)});
 try{
  api.update(null);assert.deepEqual(events,[]);
  api.update({x:0,z:0});assert.deepEqual(events,['+a','+b']);
  api.update({x:1,z:0});assert.equal(api.resident('wires').length,2,'old cell remains in the ten metre band');
  api.trim(()=>api.resident('wires').length===1);assert.deepEqual(events,['+a','+b','-a']);
  api.update({x:200,z:0});assert.deepEqual(events.slice(-1),['+c']);
  api.update({x:311,z:0});assert.deepEqual(events.slice(-1),['-b']);
  api.update({position:{x:100000,z:0},isOrthographicCamera:true});assert.equal(api.resident('wires').length,3);
 }finally{api.dispose();}
});

test('GBRh a teleport makes strict and first-ready settlement wait for the current ink set',async t=>{
 const previous=globalThis.location;globalThis.location={hostname:'localhost',search:'?qa=1'};
 t.after(()=>{if(previous===undefined)delete globalThis.location;else globalThis.location=previous;});
 let uploadGate=null;
 const e=environment({upload:()=>uploadGate?.promise}),p=planFor({cells:5,segments:2,signs:1}),owners=[];
 const api=buildStreetDressing(input(),{scene:new THREE.Scene(),renderer:e.renderer,streetProfile:'T1',
  streetVisualsFactory:(part,options)=>{const owner=buildStreetVisuals(p,{...e.options,camera:options.camera,onResidencySettled:options.onResidencySettled});owners.push(owner);return owner;}});
 t.after(()=>{uploadGate?.resolve();api.dispose();});
 api.update(perspective());await api.whenSettled({timeoutMs:10000});
 assert.equal(api.frameStats().residency.pendingCells,0);assert.equal(api.frameStats().failure,null);
 uploadGate=deferred();api.update(perspective(2));
 let strict=false,first=false;
 const waiting=api.whenSettled({timeoutMs:10000}).then(()=>{strict=true;});
 const firstWaiting=api.whenSettled({firstReady:true,timeoutMs:10000}).then(()=>{first=true;});
 for(let i=0;i<20;i++)await turn();
 assert.ok(api.frameStats().residency.pendingPages>0);assert.equal(strict,false);assert.equal(first,false);
 api.update(perspective(4));assert.equal(strict,false);
 uploadGate.resolve();await Promise.all([waiting,firstWaiting]);
 const s=api.frameStats();assert.equal(s.residency.pendingCells,0);assert.equal(s.residency.pendingPages,0);assert.equal(s.failure,null);
 assert.ok(owners.every(o=>o.frameStats().diagnostics.signs.planned===1));
});

test('GBRh every later resident draw reuses the programs compiled at activation',async()=>{
 const e=environment(),scene=new THREE.Scene(),sceneRT={},targets=[],compile=e.renderer.compileAsync;
 e.renderer.compileAsync=async(...args)=>{targets.push(e.renderer.getRenderTarget());return compile(...args);};
 const api=buildStreetVisuals(planFor({cells:6,segments:2}),{...e.options,scene,sceneRT,
  registerWarm(entry){const remove=registerWarm(entry);return ()=>remove();}});
 try{
  await api.ready;const programs=e.renderer.info.programs.length;assert.ok(programs>0);
  assert.ok(targets.length>0&&targets.every(t=>t===sceneRT),'activation warms the actual scene target');assert.equal(e.renderer.getRenderTarget(),null);
  for(const cell of [0,1,2,4]){
   await settled(api,camera(cell));scene.add(...api.meshes);
   await e.renderer.compileAsync(scene,new THREE.PerspectiveCamera());assert.equal(e.renderer.info.programs.length,programs);
  }
 }finally{api.dispose();}
});

test('GBRh an early pending-owner budget failure survives cancellation cleanup',async t=>{
 const previous=globalThis.location;globalThis.location={hostname:'localhost',search:'?qa=1'};
 t.after(()=>{if(previous===undefined)delete globalThis.location;else globalThis.location=previous;});
 const gate=deferred(),e=environment({fontGate:gate}),p=planFor({cells:2,segments:2,signs:1}),owners=[];
 let allocated=0;e.shared.library.stats=()=>({allocated,cpuRetainedBytes:0});
 const api=buildStreetDressing(input(),{scene:new THREE.Scene(),renderer:e.renderer,streetProfile:'T1',
  streetVisualsFactory:(part,options)=>{const owner=buildStreetVisuals(p,{...e.options,camera:options.camera});owners.push(owner);return owner;}});
 t.after(()=>{gate.resolve();api.dispose();});api.update(perspective());
 for(let i=0;i<500&&(owners.length<2||owners.some(o=>!o.frameStats().residency.pendingCells));i++)await turn();
 assert.equal(owners.length,2);assert.ok(owners.every(o=>o.frameStats().residency.pendingCells>0));
 allocated=48*1048576;const rejection=assert.rejects(api.whenSettled({timeoutMs:5000}),error=>{
  assert.equal(error.message,'Street dressing resident resources exceed whole-profile budget');assert.ok(error.resources);return true;
 });
 api.update(perspective(1));await rejection;for(let i=0;i<10;i++)await turn();
 const failure=api.frameStats().failure;assert.equal(failure.message,'Street dressing resident resources exceed whole-profile budget');assert.ok(failure.resources);
});

test('GBRh activation waits for a camera change while compilation is held',async()=>{
 const warm=deferred(),entered=deferred();let ink=null;
 const e=environment({upload:()=>ink?.promise}),compile=e.renderer.compileAsync;
 e.renderer.compileAsync=async(...args)=>{entered.resolve();await warm.promise;return compile(...args);};
 const api=buildStreetVisuals(planFor({cells:4,segments:2,signs:1}),{...e.options,camera:camera(),registerWarm});
 try{
  let ready=false;const activation=api.ready.then(()=>{ready=true;});await entered.promise;
  ink=deferred();api.update(camera(2));assert.ok(api.frameStats().residency.pendingCells>0);
  warm.resolve();for(let i=0;i<20;i++)await turn();assert.equal(ready,false);
  ink.resolve();await activation;const s=await settled(api,camera(2));assert.equal(s.residency.pendingPages,0);assert.equal(s.diagnostics.signs.planned,1);
 }finally{warm.resolve();ink?.resolve();api.dispose();}
});
