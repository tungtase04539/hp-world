import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,DirectionalLight,PerspectiveCamera,Mesh,InstancedMesh,BatchedMesh,SkinnedMesh,Bone,Skeleton,BoxGeometry,MeshLambertMaterial,Matrix4,Uint16BufferAttribute,Float32BufferAttribute} from 'three';
import {createShadowCache} from '../js/gfx/shadow/cache.js';
import {cascadeLayout,fitCascade} from '../js/gfx/shadow/csm.js';

function setup(profile='T3'){
 const scene=new Scene(),sun=new DirectionalLight(),camera=new PerspectiveCamera(55,1,.1,1000),draws=[];sun.castShadow=true;scene.add(sun);camera.position.set(0,8,15);camera.lookAt(0,2,-30);camera.updateMatrixWorld();
 let target=null;const renderer={shadowMap:{enabled:true},info:{autoReset:true,render:{calls:0}},autoClear:true,getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},getClearColor:c=>c.set(0),getClearAlpha:()=>1,setClearColor(){},clear(){},getViewport:v=>v.set(0,0,512,512),setViewport(){},getScissor:v=>v.set(0,0,512,512),setScissor(){},getScissorTest:()=>false,setScissorTest(){},render(group){const visible=group.children.filter(p=>p.visible);draws.push({members:group.children.map(p=>p.name),visible:visible.map(p=>p.name),proxies:group.children.slice()});renderer.info.render.calls+=visible.length;}};
 const cache=createShadowCache({renderer,scene,sun,camera,profile}),frame={camera,sunDir:{x:0,y:1,z:0},softDeg:.7};
 function add(name,x=0,y=1,z=0,geometry=new BoxGeometry(1,2,1)){const mesh=new Mesh(geometry,new MeshLambertMaterial());mesh.name=name;mesh.castShadow=true;mesh.userData.gfxSys='actors';mesh.position.set(x,y,z);scene.add(mesh);return mesh;}
 function update(){draws.length=0;cache.update(frame);return draws.filter(d=>d.members.some(n=>n.startsWith('gfx4b_depth_')));}
 return {scene,sun,camera,renderer,cache,frame,draws,add,update,dispose(){cache.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}};
}
const present=(draw,name)=>draw.visible.includes('gfx4b_depth_'+name);

test('XB4bFU dynamic distance and light-space culls are per cascade and preserve intersecting bounds',()=>{
 for(const profile of ['T3','T2']){
  const s=setup(profile);s.add('near');s.add('ring',100);s.add('remote',10000);s.add('overlap',80,1,0,new BoxGeometry(30,2,2));
  try{for(let frame=0;frame<2;frame++){
   const draws=s.update();assert.equal(draws.length,2);
   assert.ok(draws.every(d=>present(d,'near')&&present(d,'overlap')&&!present(d,'remote')));
   assert.equal(present(draws[0],'ring'),false);assert.equal(present(draws[1],'ring'),true);
  }}finally{s.dispose();}
 }
});

test('XB4bFU culling uses the retained map fit, conservative upstream margin and aerial bounds',()=>{
 const s=setup();
 try{
  const fit=fitCascade(0,s.camera,s.frame.sunDir,cascadeLayout('T3'),{});s.add('edge',-fit.halfSize+.1,1,15);s.update();const before=s.cache.stats();
  s.camera.position.x=5;const draws=s.update();assert.deepEqual(s.cache.stats().cascades.map(r=>r.static),before.cascades.map(r=>r.static));assert.ok(present(draws[0],'edge'),'candidate fit must not clip a retained map');
  s.frame.sunDir={x:.8,y:.6,z:0};s.add('upstream',95,40,0);assert.ok(present(s.update()[0],'upstream'),'a caster beyond receiver far can still project into the live layer');
  s.add('aerial',300);s.cache.setAerial({halfSize:400});assert.ok(present(s.update()[0],'aerial'));
 }finally{s.dispose();}
});

test('XB4bFU dynamic instances recover from stale owner bounds, matrix uploads, count and buffer replacement',()=>{
 const s=setup(),mesh=new InstancedMesh(new BoxGeometry(),new MeshLambertMaterial(),2);mesh.name='instances';mesh.castShadow=true;mesh.userData.gfxSys='traffic';mesh.count=1;mesh.setMatrixAt(0,new Matrix4().makeTranslation(10000,1,0));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();s.scene.add(mesh);const original=mesh.boundingSphere,center=original.center.clone();
 try{
  assert.ok(s.update().every(d=>!present(d,'instances')));
  mesh.setMatrixAt(0,new Matrix4().makeTranslation(0,1,0));mesh.instanceMatrix.needsUpdate=true;
  let draws=s.update();assert.ok(draws.every(d=>present(d,'instances')));assert.notEqual(draws[0].proxies[0].boundingSphere,original);
  mesh.count=0;assert.ok(s.update().every(d=>!present(d,'instances')));mesh.count=1;
  const replacement=mesh.instanceMatrix.clone();new Matrix4().makeTranslation(10000,1,0).toArray(replacement.array,0);mesh.instanceMatrix=replacement;assert.ok(s.update().every(d=>!present(d,'instances')));
  new Matrix4().makeTranslation(0,1,0).toArray(replacement.array,0);replacement.needsUpdate=true;assert.ok(s.update().every(d=>present(d,'instances')));
  mesh.userData.gfxSys='street';s.update();mesh.userData.gfxSys='traffic';assert.ok(s.update().every(d=>present(d,'instances')));
  assert.equal(mesh.boundingSphere,original);assert.deepEqual(original.center,center);assert.equal(mesh.castShadow,true);
 }finally{s.dispose();}
});

test('XB4bFU dynamic batch culling keeps bounds and matrix texture ownership separate',()=>{
 const s=setup(),batch=new BatchedMesh(2,60,100,new MeshLambertMaterial()),geometry=new BoxGeometry(),id=batch.addGeometry(geometry),instance=batch.addInstance(id);batch.name='batch';batch.castShadow=true;batch.userData.gfxSys='traffic';batch.setMatrixAt(instance,new Matrix4().makeTranslation(10000,1,0));batch.computeBoundingSphere();s.scene.add(batch);const bounds=batch.boundingSphere,center=bounds.center.clone(),data=batch._matricesTexture.image.data;
 try{
  assert.ok(s.update().every(d=>!present(d,'batch')));batch.setMatrixAt(instance,new Matrix4().makeTranslation(0,1,0));const draws=s.update();assert.ok(draws.every(d=>present(d,'batch')));
  assert.notEqual(draws[0].proxies[0].boundingSphere,bounds);assert.equal(batch.boundingSphere,bounds);assert.deepEqual(bounds.center,center);assert.equal(batch._matricesTexture.image.data,data);
  let disposed=false;batch._matricesTexture.addEventListener('dispose',()=>{disposed=true;});s.cache.dispose();assert.equal(disposed,false);
 }finally{s.dispose();batch.dispose();geometry.dispose();}
});

test('XB4bFU animated skin bounds follow bones without mutating owner bounds',()=>{
 const s=setup(),geometry=new BoxGeometry(),n=geometry.getAttribute('position').count,weights=new Float32Array(n*4);for(let i=0;i<n;i++)weights[i*4]=1;
 geometry.setAttribute('skinIndex',new Uint16BufferAttribute(new Uint16Array(n*4),4));geometry.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
 const mesh=new SkinnedMesh(geometry,new MeshLambertMaterial()),bone=new Bone();mesh.add(bone);mesh.bind(new Skeleton([bone]));mesh.name='skin';mesh.castShadow=true;mesh.userData.gfxSys='actors';s.scene.add(mesh);bone.position.x=10000;s.scene.updateMatrixWorld();mesh.computeBoundingSphere();const ownerBounds=mesh.boundingSphere,center=ownerBounds.center.clone();
 try{
  assert.ok(s.update().every(d=>!present(d,'skin')));bone.position.x=0;assert.ok(s.update().every(d=>present(d,'skin')));assert.equal(mesh.boundingSphere,ownerBounds);assert.deepEqual(ownerBounds.center,center);
 }finally{s.dispose();mesh.skeleton.dispose();}
});

test('XB4bFU explicit frustum opt-out, parent visibility and source transforms survive proxy culling',()=>{
 const s=setup(),mesh=s.add('unculled',10000);mesh.frustumCulled=false;
 try{
  assert.ok(s.update().every(d=>present(d,'unculled')));mesh.visible=false;assert.ok(s.update().every(d=>!present(d,'unculled')));mesh.visible=true;mesh.frustumCulled=true;mesh.position.set(0,1,0);mesh.scale.set(2,3,4);assert.ok(s.update().every(d=>present(d,'unculled')));assert.deepEqual(mesh.scale.toArray(),[2,3,4]);assert.equal(mesh.visible,true);
 }finally{s.dispose();}
});

test('XB4bFU T2M does not compute bounds for actors that have no dynamic map',()=>{
 const s=setup('T2M'),mesh=s.add('contactOnly');mesh.geometry.computeBoundingSphere=()=>{throw Error('unused dynamic bound');};
 try{assert.doesNotThrow(s.update);assert.equal(s.cache.info().dynamicCasters,1);assert.equal(s.cache.stats().cascades[0].dynamic,0);assert.equal(mesh.castShadow,true);}finally{s.dispose();}
});
