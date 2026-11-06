import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, DirectionalLight, HemisphereLight, PerspectiveCamera, Mesh, BatchedMesh, BoxGeometry, MeshLambertMaterial, MeshStandardMaterial, MeshBasicMaterial, ShaderLib, UniformsUtils, Matrix4 } from 'three';
import { createShadowCache, isDynamicCaster } from '../js/gfx/shadow/cache.js';
import { cascadeLayout } from '../js/gfx/shadow/csm.js';
import { installShadows } from '../js/gfx/shadow/index.js';

function setup(profile='T3'){
 const scene=new Scene(),sun=new DirectionalLight(),camera=new PerspectiveCamera(55,1,.1,1000);sun.castShadow=true;scene.add(new HemisphereLight(),new DirectionalLight(),sun);
 const mesh=new Mesh(new BoxGeometry(),new MeshLambertMaterial());mesh.castShadow=true;scene.add(mesh);
 let target=null,clear=0;const renderer={shadowMap:{enabled:true,autoUpdate:false,needsUpdate:false},info:{autoReset:true,render:{calls:0}},xr:{enabled:false},autoClear:true,
 getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},getClearColor:c=>c.set(0),getClearAlpha:()=>1,setClearColor:()=>{},clear:()=>{clear++;},render:s=>{renderer.info.render.calls+=s.children.filter(c=>c.visible!==false).length;},
 getViewport:v=>v.set(0,0,512,512),setViewport:()=>{},getScissor:v=>v.set(0,0,512,512),setScissor:()=>{},getScissorTest:()=>false,setScissorTest:()=>{}};
 const layout=cascadeLayout(profile),cache=createShadowCache({renderer,scene,sun,camera,profile,layout});return {scene,sun,camera,mesh,renderer,cache};
}
test('XB4b patch is lit-only, strict, idempotent, shares uniforms and a constant session key',()=>{
 const {cache}=setup();const p=cache.patch;assert.equal(p.id,'xb4b-cascades');assert.equal(p.xb3Chunks,null);assert.ok(p.appliesTo(new MeshLambertMaterial()));assert.ok(p.appliesTo(new MeshStandardMaterial()));assert.equal(p.appliesTo(new MeshBasicMaterial()),false);
 const shaders=['lambert','standard'].map(k=>({vertexShader:ShaderLib[k].vertexShader,fragmentShader:ShaderLib[k].fragmentShader,uniforms:UniformsUtils.clone(ShaderLib[k].uniforms)}));
 for(const sh of shaders){p.transform(sh);const a=sh.fragmentShader,b=sh.vertexShader;p.transform(sh);assert.equal(sh.fragmentShader,a);assert.equal(sh.vertexShader,b);for(const [k,u]of Object.entries(p.uniforms))assert.equal(sh.uniforms[k],u);}
 for(const stage of ['vertexShader','fragmentShader']){const sh={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};sh[stage]='void main(){}';assert.throws(()=>p.transform(sh),/xb4b: missing/);}
 assert.throws(()=>p.transform({vertexShader:ShaderLib.standard.vertexShader,uniforms:{}}),/xb4b: missing fragmentShader/);
 const key=p.cacheKey;cache.invalidate();cache.setAerial({halfSize:400});assert.equal(p.cacheKey,key);cache.dispose();
});
test('XB4b dynamic classification inherits subsystem tags and explicit marks without tagging statics',()=>{
 const {cache,mesh,scene}=setup();for(const sys of ['traffic','npc','actors']){const group=new Scene();group.userData.gfxSys=sys;const m=mesh.clone();group.add(m);assert.equal(isDynamicCaster(m),true);}
 assert.equal(isDynamicCaster(mesh),false);cache.markDynamic(mesh);assert.equal(cache.info().dynamicCasters,1);assert.equal(mesh.castShadow,true);assert.equal(scene.children.includes(mesh),true);cache.dispose();
});
test('XB4b cache keeps statics untouched while dynamic layers render each T3/T2 update',()=>{
 for(const profile of ['T3','T2','T2M']){const {cache,camera,mesh}=setup(profile);cache.markDynamic(mesh);const f={camera,sunDir:{x:0,y:1,z:0},softDeg:.7,dt:1/60};cache.update(f);const a=cache.stats();cache.update(f);const b=cache.stats();assert.deepEqual(b.cascades.map(x=>x.static),a.cascades.map(x=>x.static));assert.deepEqual(b.cascades.map((x,i)=>x.dynamic-a.cascades[i].dynamic),b.cascades.map(x=>profile==='T2M'||x.far?0:1));assert.equal(b.samplers,cascadeLayout(profile).samplers);assert.ok(b.mapBytes>0);cache.dispose();}
});
test('XB4b actor proxies share transforms/instances, never enter static draws, and restore renderer state',()=>{
 const s=setup(),seen=[],render=s.renderer.render;s.mesh.userData.gfxSys='actors';s.cache.markDynamic(s.mesh);s.renderer.render=scene=>{seen.push(scene.children.filter(m=>m.visible).map(m=>({name:m.name,matrix:m.matrixWorld})));render(scene);};
 s.cache.update({sunDir:{x:0,y:1,z:0},camera:s.camera});assert.ok(seen.slice(0,3).every(draw=>draw.length===0));assert.ok(seen.slice(3).every(draw=>draw.length===1&&draw[0].matrix===s.mesh.matrixWorld));
 assert.equal(s.mesh.castShadow,true);assert.equal(s.renderer.autoClear,true);assert.equal(s.renderer.info.autoReset,true);assert.equal(s.renderer.getRenderTarget(),null);assert.equal(s.sun.shadow.needsUpdate,false);s.cache.dispose();
});
test('XB4b removal invalidates a stale static map, and disposing restores the sun shadow matrix',()=>{
 const s=setup(),matrix=s.sun.shadow.matrix.clone();s.cache.update({sunDir:{x:0,y:1,z:0},camera:s.camera});const before=s.cache.stats();s.mesh.removeFromParent();s.cache.update({sunDir:{x:0,y:1,z:0},camera:s.camera});assert.ok(s.cache.stats().cascades.every((r,i)=>r.static===before.cascades[i].static+1));assert.equal(s.cache.info().staticCasters,0);s.cache.dispose();assert.deepEqual(s.sun.shadow.matrix.elements,matrix.elements);
});
test('XB4b hiding a parked caster clears its cached shadow and aerial accepts the legacy ground box',()=>{
 const s=setup(),frame={sunDir:{x:0,y:1,z:0},camera:s.camera};s.cache.update(frame);const n=s.cache.stats().cascades[0].static;
 s.mesh.visible=false;s.cache.update(frame);assert.equal(s.cache.stats().cascades[0].static,n+1);
 s.cache.setAerial({cx:10,cz:20,half:100,asp:2});assert.deepEqual(s.cache.info().layout.aerial.center,{x:10,y:0,z:20});assert.equal(s.cache.info().layout.aerial.halfSize,Math.hypot(200,100)+30);s.cache.dispose();
});
test('XB4b batched depth borrows source matrices and retains its own indirect draw table',()=>{
 const s=setup(),batch=new BatchedMesh(2,50,100,new MeshLambertMaterial()),geometry=new BoxGeometry(),id=batch.addGeometry(geometry);batch.addInstance(id);batch.castShadow=true;s.scene.add(batch);
 const matrixData=batch._matricesTexture.image.data,indirectData=batch._indirectTexture.image.data;
 let proxy;const render=s.renderer.render;s.renderer.render=scene=>{proxy??=scene.children.find(o=>o.isBatchedMesh);render(scene);};s.cache.update({sunDir:{x:0,y:1,z:0},camera:s.camera});
 assert.equal(batch._matricesTexture.image.data,matrixData);assert.equal(batch._indirectTexture.image.data,indirectData);
 assert.equal(proxy.geometry,batch.geometry);assert.equal(proxy._matricesTexture,batch._matricesTexture);assert.equal(proxy._instanceInfo,batch._instanceInfo);assert.notEqual(proxy._indirectTexture,batch._indirectTexture);
 batch.setMatrixAt(0,new Matrix4().makeTranslation(3,0,0));s.cache.invalidate();s.cache.update({sunDir:{x:0,y:1,z:0},camera:s.camera});assert.equal(proxy._matricesTexture,batch._matricesTexture);
 let disposed=false;batch._matricesTexture.addEventListener('dispose',()=>{disposed=true;});s.cache.dispose();assert.equal(disposed,false);batch.dispose();geometry.dispose();
});
test('XB4b install lower profiles are contact-only/no-op and keep diagnostics in their own key',()=>{
 for(const profile of ['T1','T0']){const s=setup(profile);s.cache.dispose();const api=installShadows({...s,profile});assert.equal(api.layout.live.length,0);api.update({camera:s.camera,dt:1/60});assert.equal(api.cache.stats().mapBytes,0);assert.equal(!!api.contact.mesh,profile==='T1');api.dispose();}
});
