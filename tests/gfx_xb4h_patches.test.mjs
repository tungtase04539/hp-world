import test from 'node:test';
import assert from 'node:assert/strict';
// This suite imports the browser bridge; initialize its Node DOM/Three loader
// before linking browser modules (including world/weather).
import './net/register.mjs';
const THREE=await import('three');
const { installMaterialPatches, installXb4, xb4Xb3Chunks, xb4Date, createXb4ShadowRoster, deferXb4Compiles }=await import('../js/gfx/xb4_install.js');
const { createFog2Pass }=await import('../js/gfx/weather/fog2.js');
const { createChunks }=await import('../js/gfx/materials/chunks.js');
const { createWetState }=await import('../js/gfx/weather/wetness.js');
const { createWetInput, setXb4WetState }=await import('../js/gfx/surfaces/wet_input.js');

const classes=['MeshLambertMaterial','MeshPhongMaterial','MeshStandardMaterial','MeshPhysicalMaterial'];
const descriptors=()=>classes.map(n=>Object.getOwnPropertyDescriptors(THREE[n].prototype));
const shader=()=>({uniforms:{},vertexShader:'#include <common>\nvoid main(){}',fragmentShader:'#include <common>\nvoid main(){\n#include <lights_fragment_begin>\n#include <lights_fragment_end>\n}'});
const patch=(id)=>({id,cacheKey:id+':v1',appliesTo:m=>classes.some(n=>m['is'+n]),transform(s){s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n// '+id);},xb3Chunks:[{slot:'light_end',id,code:'// '+id,uniforms:{}}]});
const patches=()=>['xb4b-cascades','xb4a-cloud','xb4c-grid','xb4d-fog'].map(patch);

test('XB4H own hook then cascades, cloud, grid, fog in actual GLSL order on every lit class',()=>{
 const active=patches(),install=installMaterialPatches(THREE,active);
 try {for(const name of classes){const m=new THREE[name]();m.onBeforeCompile=function(s){s.fragmentShader+='\n// own';};const s=shader();m.onBeforeCompile(s,{});
  assert.ok(s.fragmentShader.includes('// own'));const indices=active.map(p=>s.fragmentShader.indexOf('// '+p.id));assert.deepEqual(indices,[...indices].sort((a,b)=>a-b));assert.ok(indices.every(i=>i>=0));}}
 finally{install.dispose();}
});
test('XB4H preserves original default/custom keys, late materials and hooks assigned after install',()=>{
 const old=new THREE.MeshStandardMaterial();old.onBeforeCompile=function oldHook(s){s.uniforms.old={value:1};};const original=old.customProgramCacheKey();
 const scene=new THREE.Scene();scene.add(new THREE.Mesh(new THREE.BoxGeometry(),old));const install=installMaterialPatches(THREE,patches());
 try{install.sweep(scene);assert.ok(old.customProgramCacheKey().startsWith(original+'|xb4:'));
  const a=new THREE.MeshLambertMaterial(),b=new THREE.MeshLambertMaterial();a.onBeforeCompile=function red(s){s.uniforms.red={value:1};};b.onBeforeCompile=function blue(s){s.uniforms.blue={value:1};};
  assert.notEqual(a.customProgramCacheKey(),b.customProgramCacheKey());assert.ok(a.customProgramCacheKey().startsWith(a.onBeforeCompile.toString()+'|xb4:'));
  const stable=new THREE.MeshPhongMaterial();assert.equal(stable.customProgramCacheKey(),new THREE.MeshPhongMaterial().customProgramCacheKey());assert.equal(stable.customProgramCacheKey(),stable.customProgramCacheKey());
  a.customProgramCacheKey=()=> 'owner:red';assert.equal(a.customProgramCacheKey(),'owner:red|xb4:'+patches().map(p=>p.cacheKey).join('|'));
  const previousKey=a.customProgramCacheKey;a.customProgramCacheKey=()=>previousKey.call(a)+'|later';assert.equal(a.customProgramCacheKey(),'owner:red|later|xb4:'+patches().map(p=>p.cacheKey).join('|'));
  const before=a.onBeforeCompile;a.onBeforeCompile=function(s,r){before.call(this,s,r);s.uniforms.after={value:1};};const s=shader();a.onBeforeCompile(s,{});assert.ok(s.uniforms.red&&s.uniforms.after);
  for(const p of patches())assert.equal(s.fragmentShader.split('// '+p.id).length-1,1);
 }finally{install.dispose();scene.children[0].geometry.dispose();}
});
test('XB4H sweep records own data property bypasses and keeps their hook and key',()=>{
 const install=installMaterialPatches(THREE,patches()),m=new THREE.MeshPhongMaterial();
 Object.defineProperty(m,'onBeforeCompile',{value:function ownData(s){s.uniforms.own={value:1};},writable:true,configurable:true});
 Object.defineProperty(m,'customProgramCacheKey',{value:()=> 'own-data-key',writable:true,configurable:true});
 const scene=new THREE.Scene();scene.add(new THREE.Mesh(new THREE.BoxGeometry(),m));
 try{install.sweep(scene);assert.ok(install.info().bypasses.length);assert.ok(m.customProgramCacheKey().startsWith('own-data-key|xb4:'));const s=shader();m.onBeforeCompile(s,{});assert.ok(s.uniforms.own);assert.ok(s.fragmentShader.includes('// xb4c-grid'));}
 finally{install.dispose();scene.children[0].geometry.dispose();}
});
test('XB4H owner capturing a composed key string retains its suffix and one patch family',()=>{
 const install=installMaterialPatches(THREE,patches());
 try{const m=new THREE.MeshLambertMaterial(),captured=m.customProgramCacheKey();m.customProgramCacheKey=()=>captured+'-edges-path';
  const key=m.customProgramCacheKey();assert.equal(key.split('|xb4:').length,2);assert.ok(key.includes('-edges-path|xb4:'));const next=key;m.customProgramCacheKey=()=>next+'|fade';assert.equal(m.customProgramCacheKey().split('|xb4:').length,2);assert.ok(m.customProgramCacheKey().includes('-edges-path|fade|xb4:'));
 }finally{install.dispose();}
});
test('XB4H borrowed hook and key on a warm-up clone preserve one patch family',()=>{
 const install=installMaterialPatches(THREE,patches());
 try{
  const source=new THREE.MeshStandardMaterial();source.onBeforeCompile=function owner(s){s.uniforms.owner={value:this.name};};source.customProgramCacheKey=function(){return 'owner:'+this.onBeforeCompile.toString();};
  const clone=source.clone();clone.name='clone';clone.onBeforeCompile=source.onBeforeCompile;clone.customProgramCacheKey=source.customProgramCacheKey;
  assert.equal(clone.customProgramCacheKey(),source.customProgramCacheKey());assert.equal(clone.customProgramCacheKey().split('|xb4:').length,2);
  const s=shader();clone.onBeforeCompile(s,{});assert.equal(s.uniforms.owner.value,'clone');
  for(const p of patches())assert.equal(s.fragmentShader.split('// '+p.id).length-1,1);
 }finally{install.dispose();}
});
test('XB4H XB3 gets cascades only; actor owner registers patches once and installer excludes it',()=>{
 const actorPatches=[],active=patches();const install=installMaterialPatches(THREE,active,{isActorMaterial:m=>!!m.userData.actor,registerActorPatch:p=>actorPatches.push(p)});
 try{const m=new THREE.MeshStandardMaterial();m.customProgramCacheKey=()=> 'gfx2:xb3:fixture';const s=shader();m.onBeforeCompile(s,{});
  assert.ok(s.fragmentShader.includes('// xb4b-cascades'));for(const p of active.slice(1))assert.ok(!s.fragmentShader.includes('// '+p.id));
  assert.equal(m.customProgramCacheKey(),'gfx2:xb3:fixture|xb4:xb4b-cascades:v1');
  const actor=new THREE.MeshStandardMaterial();actor.userData.actor=true;actor.onBeforeCompile=function(s){for(const p of actorPatches)p.transform(s);};const a=shader();actor.onBeforeCompile(a,{});
  assert.equal(actorPatches.length,4);for(const p of active)assert.equal(a.fragmentShader.split('// '+p.id).length-1,1);
 }finally{install.dispose();}
});
test('XB4H chunks are cloud, light, puddles in each XB3 slot, with shared uniforms',()=>{
 const make=id=>({patches:[patch(id)]}),u={value:7};const systems={sky:make('a'),light:make('c'),weatherFx:{puddles:{xb3Chunks:[{slot:'light_end',id:'d',code:'// d',uniforms:{u}}]}}};
 const entries=xb4Xb3Chunks(systems);assert.deepEqual(entries.map(e=>e.code),['// a','// c','// d']);assert.equal(entries[2].uniforms.u,u);assert.ok(entries[0].id<entries[1].id&&entries[1].id<entries[2].id);
});
test('XB4H T1 vertex fog reaches XB3 slots with the original live uniforms',()=>{
 const fog=createFog2Pass({profile:'T1'}),p=fog.riverFogVertexPatch;
 try{
  const entries=xb4Xb3Chunks({weatherFx:{patches:[p]}}),registry=createChunks();for(const e of entries)registry.register(e.slot,e);
  assert.deepEqual(entries.map(e=>e.slot),['vertex_pars','vertex_end','frag_pars','fog']);
  assert.match(registry.code('vertex_end'),/gfx4d_vertexFog=vec4/);assert.match(registry.code('fog'),/gl_FragColor.rgb=mix\(gl_FragColor.rgb/);assert.match(registry.code('fog'),/#include <fog_fragment>/);
  assert.equal(registry.uniforms().gfx4d_fogAmount,p.uniforms.gfx4d_fogAmount);assert.ok(!registry.code('fog').includes('outgoingLight'));
 }finally{fog.dispose();}
});
test('XB4H off never reads renderer or changes prototypes for absent/zero/unrelated flags',()=>{
 const before=descriptors();for(const search of ['', '?gfx2=0','?gfx2=grade']){
  const names=new URLSearchParams(search).get('gfx2')?.split(',')??[];
  const result=installXb4({flags:{has:n=>names.includes(n)},get renderer(){throw Error('off renderer access');}});assert.equal(result,null);assert.deepEqual(descriptors(),before);
 }
});
test('XB4H asserts first lit compile has not happened before modifying prototypes',()=>{
 const before=descriptors();assert.throws(()=>installXb4({flags:{has:n=>n==='sky'},renderer:{info:{programs:[{name:'MeshLambertMaterial',cacheKey:'lambert,fixture'}]}}}),/XB4H.*before.*lit|XB4H.*lit.*before/i);assert.deepEqual(descriptors(),before);
});
test('XB4H doy uses QA date/golden only under qaAllowed, otherwise synchronized UTC+7',()=>{
 const nowMs=Date.UTC(2026,11,31,18),world={trees:{getDate:()=>({doy:171})}},hp={golden:{}};
 assert.equal(xb4Date({qa:false,params:new URLSearchParams('date=06-20'),world,hp,nowMs}).doy,1);
 assert.equal(xb4Date({qa:true,params:new URLSearchParams('date=06-20'),world,nowMs}).doy,171);
 assert.equal(xb4Date({qa:true,params:new URLSearchParams(),world,hp,nowMs}).doy,171);
 assert.equal(xb4Date({qa:true,params:new URLSearchParams(),world,nowMs}).doy,1);
 assert.match(xb4Date({qa:false,world,nowMs}).source,/UTC\+7/);
});

test('XB4H exclude may inspect the owner cache key without re-entering itself',()=>{
 const install=installMaterialPatches(THREE,patches(),{exclude:(m,p)=>m.customProgramCacheKey().startsWith('special:')&&p.id==='xb4c-grid'});
 try{const m=new THREE.MeshStandardMaterial();m.customProgramCacheKey=()=> 'special:glass';const s=shader();m.onBeforeCompile(s,{});assert.ok(!s.fragmentShader.includes('// xb4c-grid'));assert.ok(!m.customProgramCacheKey().includes('xb4c-grid'));}finally{install.dispose();}
});

test('XB4H shadow roster keeps full static matrices across cull, streaming and exceptions',()=>{
 const scene=new THREE.Scene(),geometry=new THREE.BoxGeometry(),material=new THREE.MeshStandardMaterial(),matrix=new THREE.Matrix4();
 const make=()=>{const m=new THREE.InstancedMesh(geometry,material,3);m.castShadow=true;for(let i=0;i<3;i++)m.setMatrixAt(i,matrix.makeTranslation(i*10,0,0));return m;};
 const first=make();scene.add(first);let invalidations=0;const roster=createXb4ShadowRoster(scene,()=>invalidations++);
 const late=make();scene.add(late);for(const m of [first,late]){m.setMatrixAt(0,matrix.makeTranslation(20,0,0));m.count=0;m.visible=false;}
 try{
  assert.throws(()=>roster.withFull(()=>{for(const m of [first,late]){assert.equal(m.count,3);assert.equal(m.instanceMatrix.array[12],0);assert.equal(m.visible,true);}throw Error('render failed');}),/render failed/);
  for(const m of [first,late]){assert.equal(m.count,0);assert.equal(m.instanceMatrix.array[12],20);assert.equal(m.visible,false);}
  late.userData.gfxSys='traffic';roster.withFull(()=>assert.equal(late.count,0));scene.remove(first);assert.equal(roster.info().groups,1);assert.ok(invalidations>=2);
 }finally{roster.dispose();geometry.dispose();material.dispose();}
});

test('XB4H XB6 wet seam reads the rendered XB4d state without integrating it twice',()=>{
 const wet=createWetState(),input=createWetInput();wet.update(0,{state:'clear',wetness:0,precipitation:0});wet.update(240,{state:'thunderstorm',wetness:1,precipitation:1});const before=wet.state();
 setXb4WetState(wet);
 try{assert.deepEqual(input.update(480,{wetness:0,rain:0}),before);assert.deepEqual(input.stepAt(1000),before);assert.deepEqual(input.state(),before);assert.deepEqual(wet.state(),before);}
 finally{setXb4WetState(null);}
});

test('XB4H holds early asset/tour compiles until patches exist and preserves each render target',async()=>{
 const calls=[],screen={name:'screen'},sceneRT={name:'scene'},off={has:()=>false},on={has:n=>n==='sky'};let target=screen,installed=false;
 const renderer={getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},compileAsync(root,camera,lighting){assert.ok(installed);calls.push({root,camera,lighting,target});return Promise.resolve(new Set([root]));}};
 const descriptor=Object.getOwnPropertyDescriptor(renderer,'compileAsync');
 assert.equal(deferXb4Compiles(renderer,off),null);assert.deepEqual(Object.getOwnPropertyDescriptor(renderer,'compileAsync'),descriptor);
 const gate=deferXb4Compiles(renderer,on),a={},b={},camera={},lighting={};
 const first=renderer.compileAsync(a,camera,lighting);target=sceneRT;const second=renderer.compileAsync(b,camera,lighting);target=screen;
 assert.equal(calls.length,0);assert.equal(gate.info().queued,2);installed=true;await gate.release();
 assert.deepEqual(await first,new Set([a]));assert.deepEqual(await second,new Set([b]));assert.equal(calls[0].target,screen);assert.equal(calls[1].target,sceneRT);assert.equal(target,screen);
 assert.deepEqual(Object.getOwnPropertyDescriptor(renderer,'compileAsync'),descriptor);assert.equal(gate.info().released,true);assert.equal(gate.info().completed,2);
 await gate.release();assert.equal(calls.length,2);
});
test('XB4H tour compiles use the actual scene target while partial and explicit targets retain theirs',async()=>{
 const world={},partial={},camera={},sceneRT={},explicit={},calls=[];let target=null;
 const renderer={getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},compileAsync:async root=>{calls.push([root,target]);}};
 const gate=deferXb4Compiles(renderer,{has:n=>n==='light'});
 const queued=renderer.compileAsync(world,camera);gate.sceneTarget(world,sceneRT);await gate.release();await queued;
 await renderer.compileAsync(world,camera);await renderer.compileAsync(partial,camera,world);target=explicit;await renderer.compileAsync(world,camera);
 assert.deepEqual(calls,[[world,sceneRT],[world,sceneRT],[partial,null],[world,explicit]]);assert.equal(target,explicit);
});

// Alpha is the only class parameter being shared; keep blend/depth ownership.
test('XB4HFUFU T1 class programs share opaque/fade alpha without changing blend semantics',()=>{
 const opaque=new THREE.MeshLambertMaterial({opacity:.7}),alpha=new THREE.MeshLambertMaterial({transparent:true,opacity:.4});
 const scene=new THREE.Scene(),g=new THREE.BoxGeometry();scene.add(new THREE.Mesh(g,opaque),new THREE.Mesh(g,alpha));
 const install=installMaterialPatches(THREE,patches(),{shareOpaquePrograms:true});
 try{
  install.sweep(scene);assert.equal(opaque.blending,THREE.NoBlending);assert.equal(alpha.blending,THREE.NormalBlending);assert.equal(opaque.transparent,false);assert.equal(alpha.depthWrite,true);
  assert.equal(opaque.customProgramCacheKey(),alpha.customProgramCacheKey());
  const make=()=>({uniforms:{},opaque:false,vertexShader:'#include <common>',fragmentShader:'#include <lights_fragment_end>\n#include <opaque_fragment>'});
  const a=make(),b=make();opaque.onBeforeCompile(a);alpha.onBeforeCompile(b);assert.equal(a.fragmentShader,b.fragmentShader);assert.equal(a.uniforms.gfx4h_opaque.value,1);assert.equal(b.uniforms.gfx4h_opaque.value,0);
  opaque.transparent=true;assert.equal(opaque.blending,THREE.NormalBlending);assert.equal(a.uniforms.gfx4h_opaque.value,0);
  const clone=opaque.clone();assert.equal(clone.blending,THREE.NormalBlending);clone.transparent=false;assert.equal(clone.blending,THREE.NoBlending);clone.customProgramCacheKey=()=>opaque.customProgramCacheKey()+'|copy';assert.equal(clone.customProgramCacheKey().split('gfx4h:alpha:v1').length,2);
  const custom=new THREE.MeshLambertMaterial({blending:THREE.AdditiveBlending});assert.equal(custom.blending,THREE.AdditiveBlending);const c=make();custom.onBeforeCompile(c);assert.equal(c.uniforms.gfx4h_opaque.value,0);
 }finally{install.dispose();g.dispose();}
 assert.equal(opaque.blending,THREE.NormalBlending);assert.equal(alpha.blending,THREE.NormalBlending);
});

test('XB4HFUFU Basic opaque/fade programs share alpha and restore their descriptors',()=>{
 const before=Object.getOwnPropertyDescriptors(THREE.MeshBasicMaterial.prototype),install=installMaterialPatches(THREE,patches(),{shareOpaquePrograms:true});
 const a=new THREE.MeshBasicMaterial({opacity:.7}),b=new THREE.MeshBasicMaterial({transparent:true,opacity:.3});
 try{
  assert.equal(a.blending,THREE.NoBlending);assert.equal(b.blending,THREE.NormalBlending);
  assert.equal(a.customProgramCacheKey(),b.customProgramCacheKey());
  const s={uniforms:{},opaque:true,vertexShader:'',fragmentShader:'#include <opaque_fragment>'};a.onBeforeCompile(s);
  assert.equal(s.opaque,false);assert.equal(s.uniforms.gfx4h_opaque.value,1);assert.ok(!s.fragmentShader.includes('// xb4c-grid'));
  a.transparent=true;assert.equal(s.uniforms.gfx4h_opaque.value,0);assert.equal(a.blending,THREE.NormalBlending);
 }finally{install.dispose();}
 assert.deepEqual(Object.getOwnPropertyDescriptors(THREE.MeshBasicMaterial.prototype),before);
 assert.equal(a.blending,THREE.NormalBlending);
});

test('XB4HFUFU compile gate prepares late material data descriptors before key lookup',async()=>{
 const root={},camera={},target={},seen=[];let rt=null,prepared=false;
 const renderer={getRenderTarget:()=>rt,setRenderTarget:t=>{rt=t;},compileAsync:async object=>{assert.equal(prepared,true);seen.push([object,rt]);}};
 const gate=deferXb4Compiles(renderer,{has:n=>n==='light'});
 gate.prepareMaterials(object=>{assert.equal(object,root);prepared=true;});gate.sceneTarget(root,target);
 const queued=renderer.compileAsync(root,camera);await gate.release();await queued;prepared=false;await renderer.compileAsync(root,camera);
 assert.deepEqual(seen,[[root,target],[root,target]]);assert.equal(rt,null);
});
