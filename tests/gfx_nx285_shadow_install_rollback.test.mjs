import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, DirectionalLight, PerspectiveCamera, Mesh, BoxGeometry, MeshLambertMaterial, WebGLRenderTarget, Color, Vector4 } from 'three';
import { installShadows } from '../js/gfx/shadow/index.js';
import { registerWarm, listWarm } from '../js/gfx/warmup.js';

let fixtureId=0;
function fixture(t) {
  const scene=new Scene(),sun=new DirectionalLight(),camera=new PerspectiveCamera(55,1,.1,1000);
  const geometry=new BoxGeometry(),material=new MeshLambertMaterial(),borrowed=new Mesh(geometry,material);
  const actor=new Mesh(geometry,material),borrowedMap=new WebGLRenderTarget(4,4);
  borrowed.name='gfx4b_contact';borrowed.castShadow=true;borrowed.receiveShadow=true;
  actor.userData.gfxSys='actors';actor.castShadow=true;actor.position.set(2,1,3);
  sun.castShadow=true;sun.position.set(10,20,30);sun.target.position.set(1,2,3);
  sun.shadow.map=borrowedMap;sun.shadow.autoUpdate=true;sun.shadow.needsUpdate=true;
  sun.shadow.matrix.makeTranslation(3,4,5);sun.shadow.bias=-.001;sun.shadow.normalBias=.04;
  scene.add(sun,sun.target,borrowed,actor);scene.updateMatrixWorld();
  const children=[...scene.children],warmBefore=listWarm(),removers=[],contacts=[],maps=[];
  const borrowedDisposals={geometry:0,material:0,map:0};
  geometry.addEventListener('dispose',()=>borrowedDisposals.geometry++);
  material.addEventListener('dispose',()=>borrowedDisposals.material++);
  borrowedMap.addEventListener('dispose',()=>borrowedDisposals.map++);
  const shadow=sun.shadow,sunState={map:shadow.map,autoUpdate:shadow.autoUpdate,needsUpdate:shadow.needsUpdate,
    matrix:shadow.matrix,elements:[...shadow.matrix.elements],camera:shadow.camera,target:sun.target,
    position:sun.position.toArray(),targetPosition:sun.target.position.toArray(),color:sun.color.toArray(),
    intensity:sun.intensity,castShadow:sun.castShadow,bias:shadow.bias,normalBias:shadow.normalBias};
  const clearColor=new Color(.1,.2,.3),viewport=new Vector4(1,2,128,128),scissor=new Vector4(3,4,64,64);
  let renderTarget=borrowedMap,alpha=.5,scissorTest=true;
  const renderer={shadowMap:{enabled:true,autoUpdate:false,needsUpdate:false},xr:{enabled:false},autoClear:true,
    info:{autoReset:true,render:{calls:0}},getRenderTarget:()=>renderTarget,setRenderTarget:rt=>{renderTarget=rt;},
    getClearColor:out=>out.copy(clearColor),getClearAlpha:()=>alpha,setClearColor:(color,a)=>{clearColor.set(color);alpha=a;},
    getViewport:out=>out.copy(viewport),setViewport:(...args)=>{args.length===1?viewport.copy(args[0]):viewport.set(...args);},
    getScissor:out=>out.copy(scissor),setScissor:(...args)=>{args.length===1?scissor.copy(args[0]):scissor.set(...args);},
    getScissorTest:()=>scissorTest,setScissorTest:value=>{scissorTest=value;},clear(){},
    render(group){renderer.info.render.calls+=group.children.filter(object=>object.visible).length;}};
  const f={scene,sun,camera,renderer,borrowed,actor,material,geometry,borrowedMap,borrowedDisposals,
    children,contacts,maps,sunState,propsLists:{cars:[{x:1,y:0,z:1}]}};
  f.register=entry=>{const remove=registerWarm(entry);removers.push(remove);return remove;};
  f.register({id:'nx285.unrelated.'+(++fixtureId),material,targets:['scene']});
  f.warm=listWarm();
  f.observeMap=()=>{
    const target=sun.shadow.map;
    assert.notEqual(target,borrowedMap);
    let record=maps.find(row=>row.target===target);
    if(!record){record={target,disposals:0};target.addEventListener('dispose',()=>record.disposals++);maps.push(record);}
    return record;
  };
  const add=scene.add;
  scene.add=function(...objects){
    const added=objects.filter(object=>object.name==='gfx4b_contact');
    for(const mesh of added){
      const record={mesh,meshDisposals:0,geometryDisposals:0,materialDisposals:0};contacts.push(record);
      mesh.addEventListener('dispose',()=>record.meshDisposals++);
      mesh.geometry.addEventListener('dispose',()=>record.geometryDisposals++);
      mesh.material.addEventListener('dispose',()=>record.materialDisposals++);
      f.beforeAdd?.(record);
    }
    const result=add.apply(this,objects);
    for(const record of contacts.filter(row=>added.includes(row.mesh)))f.afterAdd?.(record);
    return result;
  };
  t.after(()=>{
    for(const remove of removers)remove();
    for(const row of contacts){
      row.mesh.removeFromParent();
      if(!row.meshDisposals)row.mesh.dispose();
      if(!row.geometryDisposals)row.mesh.geometry.dispose();
      if(!row.materialDisposals)row.mesh.material.dispose();
    }
    for(const row of maps)if(!row.disposals)row.target.dispose();
    geometry.dispose();material.dispose();borrowedMap.dispose();
    assert.deepEqual(listWarm(),warmBefore);
  });
  return f;
}

function assertChildren(f,expected=f.children) {
  assert.equal(f.scene.children.length,expected.length,'exact scene membership');
  expected.forEach((object,i)=>assert.equal(f.scene.children[i],object,'scene child identity '+i));
}
function assertBorrowed(f) {
  assert.equal(f.borrowed.geometry,f.geometry);assert.equal(f.borrowed.material,f.material);
  assert.equal(f.actor.geometry,f.geometry);assert.equal(f.actor.material,f.material);
  assert.equal(f.borrowed.castShadow,true);assert.equal(f.borrowed.receiveShadow,true);
  assert.equal(f.actor.castShadow,true);assert.equal(f.actor.visible,true);
  assert.deepEqual(f.borrowedDisposals,{geometry:0,material:0,map:0});
  const state=f.sunState,shadow=f.sun.shadow;
  assert.equal(shadow.map,state.map);assert.equal(shadow.autoUpdate,state.autoUpdate);
  assert.equal(shadow.needsUpdate,state.needsUpdate);assert.equal(shadow.matrix,state.matrix);
  assert.deepEqual(shadow.matrix.elements,state.elements);assert.equal(shadow.camera,state.camera);
  assert.equal(f.sun.target,state.target);assert.deepEqual(f.sun.position.toArray(),state.position);
  assert.deepEqual(f.sun.target.position.toArray(),state.targetPosition);assert.deepEqual(f.sun.color.toArray(),state.color);
  assert.equal(f.sun.intensity,state.intensity);assert.equal(f.sun.castShadow,state.castShadow);
  assert.equal(shadow.bias,state.bias);assert.equal(shadow.normalBias,state.normalBias);
  assert.deepEqual(listWarm(),f.warm);
}
function assertContactReleased(record) {
  assert.deepEqual([record.meshDisposals,record.geometryDisposals,record.materialDisposals],[1,1,1]);
  assert.equal(record.mesh.parent,null);
}
function observeOwners(api,events,throwOwner,error) {
  for(const owner of ['contact','cache']){
    const dispose=api[owner].dispose;
    api[owner].dispose=()=>{events.push(owner);dispose();if(throwOwner===owner)throw error;};
  }
}
function assertTerminal(api,f,events) {
  const cache=api.cache.stats(),contact=api.contact.stats(),calls=f.renderer.info.render.calls;
  const count=events.length;
  f.camera.position.set(500,50,500);
  assert.doesNotThrow(()=>api.update({camera:f.camera,sunDir:{x:0,y:1,z:0},teleported:true}));
  assert.doesNotThrow(()=>api.dispose());
  assert.deepEqual(api.cache.stats(),cache);assert.deepEqual(api.contact.stats(),contact);
  assert.equal(f.renderer.info.render.calls,calls);assert.equal(events.length,count);
  assertChildren(f);assertBorrowed(f);
}

test('NX285 T1 registration failure rolls back newly owned contact resources',t=>{
  const f=fixture(t),error=new Error('nx285-warm');let registrations=0;
  assert.throws(()=>installShadows({...f,profile:'T1',registerWarm(entry){
    registrations++;
    assert.equal(entry.id,'xb4b.contact.T1');assert.equal(entry.material,f.contacts[0].mesh.material);
    assert.deepEqual(entry.targets,['scene']);assert.deepEqual(entry.profiles,['T1']);
    throw error;
  }}),caught=>caught===error);
  assert.equal(registrations,1);assert.equal(f.contacts.length,1);
  const row=f.contacts[0];
  t.diagnostic(JSON.stringify({initialChildren:f.children.length,finalChildren:f.scene.children.length,
    geometryDisposals:row.geometryDisposals,materialDisposals:row.materialDisposals,sameError:true}));
  assertContactReleased(row);assertChildren(f);assertBorrowed(f);
});

test('NX285 T1 successful install unregisters and tears down each owner once',t=>{
  const f=fixture(t),events=[];let registrations=0;
  const api=installShadows({...f,profile:'T1',registerWarm(entry){
    registrations++;const remove=f.register(entry);return ()=>{events.push('warm');remove();};
  }});
  observeOwners(api,events);
  assert.equal(registrations,1);assert.equal(api.cache.stats().mapBytes,0);
  assertChildren(f,[...f.children,api.contact.mesh]);
  const entry=listWarm().find(row=>row.id==='xb4b.contact.T1');
  assert.equal(entry.material,api.contact.mesh.material);assert.deepEqual(entry.profiles,['T1']);
  api.update({camera:f.camera});assert.ok(api.contact.stats().instances>0);
  api.dispose();api.dispose();
  assert.deepEqual(events,['warm','contact','cache']);assertContactReleased(f.contacts[0]);
  assertTerminal(api,f,events);
});

test('NX285 T0 installs no contact mesh or warm entry and disposes once',t=>{
  const f=fixture(t),events=[];let registrations=0;
  const api=installShadows({...f,profile:'T0',registerWarm(){registrations++;}});
  observeOwners(api,events);
  assert.equal(api.contact.mesh,null);assert.equal(f.contacts.length,0);assert.equal(registrations,0);
  assert.equal(api.cache.stats().mapBytes,0);assertChildren(f);assertBorrowed(f);
  api.update({camera:f.camera});api.dispose();api.dispose();
  assert.deepEqual(events,['contact','cache']);assertTerminal(api,f,events);
});

test('NX285 contact constructor failure releases the already returned cache',t=>{
  const f=fixture(t),error=new Error('nx285-contact');let reads=0,owned;
  const profile={get id(){
    if(++reads===2){owned=f.observeMap();throw error;}
    return 'T2M';
  }};
  assert.throws(()=>installShadows({...f,profile,registerWarm:f.register}),caught=>caught===error);
  assert.equal(reads,2);assert.equal(f.contacts.length,0);assert.equal(owned.disposals,1);
  assertChildren(f);assertBorrowed(f);
});

test('NX285 contact collection failure releases the already returned cache',t=>{
  const f=fixture(t),error=new Error('nx285-collect');let owned;
  const propsLists={get cars(){owned=f.observeMap();throw error;}};
  assert.throws(()=>installShadows({...f,profile:'T2M',propsLists,registerWarm:f.register}),caught=>caught===error);
  assert.equal(f.contacts.length,0);assert.equal(owned.disposals,1);assertChildren(f);assertBorrowed(f);
});

for(const phase of ['before','after'])test('NX285 attachment failure '+phase+' adding the mesh rolls back acquired handles',t=>{
  const f=fixture(t),error=new Error('nx285-attach-'+phase);let owned,registrations=0;
  f[phase==='before'?'beforeAdd':'afterAdd']=()=>{owned=f.observeMap();throw error;};
  assert.throws(()=>installShadows({...f,profile:'T2M',registerWarm(){registrations++;}}),caught=>caught===error);
  assert.equal(registrations,0);assert.equal(f.contacts.length,1);assertContactReleased(f.contacts[0]);
  assert.equal(owned.disposals,1);assertChildren(f);assertBorrowed(f);
});

test('NX285 rollback preserves the installation error when contact cleanup throws',t=>{
  const f=fixture(t),error=new Error('nx285-warm'),cleanupError=new Error('nx285-cleanup');let owned,cleanupCalls=0;
  f.afterAdd=row=>row.mesh.material.addEventListener('dispose',()=>{cleanupCalls++;throw cleanupError;});
  assert.throws(()=>installShadows({...f,profile:'T2M',registerWarm(){owned=f.observeMap();throw error;}}),caught=>caught===error);
  assert.equal(cleanupCalls,1);assert.equal(owned.disposals,1);assertContactReleased(f.contacts[0]);
  assertChildren(f);assertBorrowed(f);
});

test('NX285 duplicate warm registration keeps the existing borrowed entry intact',t=>{
  const f=fixture(t);
  f.register({id:'xb4b.contact.T1',material:f.material,targets:['scene'],profiles:['T1']});f.warm=listWarm();
  assert.throws(()=>installShadows({...f,profile:'T1',registerWarm:f.register}),/Warm id already registered: xb4b\.contact\.T1/);
  assertContactReleased(f.contacts[0]);assertChildren(f);assertBorrowed(f);
});

for(const owner of ['warm','contact','cache'])test('NX285 throwing '+owner+' cleanup still releases the other owners once',t=>{
  const f=fixture(t),events=[],error=new Error('nx285-cleanup-'+owner);
  const api=installShadows({...f,profile:'T2M',registerWarm(entry){
    const remove=f.register(entry);return ()=>{events.push('warm');remove();if(owner==='warm')throw error;};
  }});
  const owned=f.observeMap();observeOwners(api,events,owner,error);
  api.update({camera:f.camera,sunDir:{x:0,y:1,z:0}});
  assert.throws(()=>api.dispose(),caught=>caught===error);
  assert.deepEqual(events,['warm','contact','cache']);assertContactReleased(f.contacts[0]);assert.equal(owned.disposals,1);
  assertTerminal(api,f,events);
});

test('NX285 normal T3 fixture restores sun and borrowed resources after terminal teardown',t=>{
  const f=fixture(t),events=[];
  const api=installShadows({...f,profile:'T3',registerWarm(entry){
    const remove=f.register(entry);return ()=>{events.push('warm');remove();};
  }});
  const owned=f.observeMap(),targets=Object.entries(api.cache.patch.uniforms)
    .filter(([name])=>/^gfx4b_map\d+$/.test(name)||name==='gfx4b_dynamic').map(([,uniform])=>uniform.value.renderTarget);
  const targetDisposals=targets.map(()=>0);
  targets.forEach((target,i)=>target.addEventListener('dispose',()=>targetDisposals[i]++));
  api.update({camera:f.camera,sunDir:{x:0,y:1,z:0},softDeg:.7});
  assert.equal(api.cache.info().profile,'T3');assert.equal(api.cache.info().staticCasters,1);
  assert.equal(api.cache.info().dynamicCasters,1);assert.equal(api.cache.info().targets.length,3);
  assert.equal(api.cache.stats().samplers,4);assert.ok(api.cache.stats().mapBytes>0);
  assert.equal(api.cache.stats().frames,1);assert.ok(f.renderer.info.render.calls>0);
  assert.equal(f.renderer.getRenderTarget(),f.borrowedMap);assert.equal(f.renderer.autoClear,true);
  assert.equal(f.renderer.info.autoReset,true);assertChildren(f,[...f.children,api.contact.mesh]);
  api.dispose();api.dispose();
  assert.deepEqual(events,['warm']);assertContactReleased(f.contacts[0]);assert.equal(owned.disposals,1);
  assert.deepEqual(targetDisposals,[1,1,1,1]);assertTerminal(api,f,events);
});
