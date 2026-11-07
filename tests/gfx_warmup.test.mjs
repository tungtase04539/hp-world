import test from 'node:test';
import assert from 'node:assert/strict';
import { registerWarm, listWarm, warmAll, warmupAPI } from '../js/gfx/warmup.js';
import { ShaderMaterial, PerspectiveCamera, SkinnedMesh, BufferGeometry, Float32BufferAttribute } from 'three';

test('warm registry target binding, persistent material ownership, disposed quad geometries and snapshots', async () => {
  const material=new ShaderMaterial();let matDisposed=0;material.addEventListener('dispose',()=>matDisposed++);
  const unregister=registerWarm({id:'test-targets',material,targets:['scene','post','screen'],profiles:['T1']});
  assert.equal(listWarm().some(x=>x.id==='test-targets'),true);
  const sceneRT={name:'scene'},postRT={name:'post'},before={name:'before'};let target=before,disposed=0;
  const bound=[],programs=[],lightingScene={name:'real-lights'};
  const renderer={info:{programs},getRenderTarget:()=>target,setRenderTarget:rt=>{target=rt;},compileAsync:async (scene,_camera,lights)=>{
    assert.equal(lights,target===sceneRT?lightingScene:undefined);
    assert.equal(!!scene.children[0].geometry.getAttribute('normal'),target===sceneRT);
    bound.push(target);scene.children[0].geometry.addEventListener('dispose',()=>disposed++);programs.push({id:programs.length,cacheKey:`key${programs.length}`,name:'X0d.test'});
  }};
  const api=warmupAPI(renderer),snap=api.snapshot();
  await warmAll(renderer,new PerspectiveCamera(),{sceneRT,postRT,profile:'T1',lightingScene});
  assert.deepEqual(bound,[sceneRT,postRT,null]);assert.equal(target,before);assert.equal(disposed,3);assert.equal(matDisposed,0);
  assert.equal(api.since(snap).length,3);unregister();assert.equal(listWarm().some(x=>x.id==='test-targets'),false);material.dispose();
});
test('warm registry restores the previous target even if compilation rejects', async () => {
  const material=new ShaderMaterial(),unregister=registerWarm({id:'test-reject',material,targets:['screen']});let target='old';
  try{await assert.rejects(warmAll({getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},compileAsync:async()=>{throw Error('compile');}},new PerspectiveCamera(),{}),/compile/);assert.equal(target,'old');}finally{unregister();material.dispose();}
});
test('warm objects retain skinning/custom attributes and world lighting on both activity targets',async()=>{
  const geometry=new BufferGeometry(),material=new ShaderMaterial(),object=new SkinnedMesh(geometry,material);
  geometry.setAttribute('aNpcCloth',new Float32BufferAttribute([0,1,0],1));object.receiveShadow=true;
  let disposed=0;geometry.addEventListener('dispose',()=>disposed++);
  const parent={sentinel:true};object.parent=parent;
  const remove=registerWarm({id:'owned-npc',object,targets:['scene','screen']}),lightingScene={},sceneRT={};let target='saved',calls=0;
  try{await warmAll({getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},async compileAsync(scene,camera,lighting){
    const proxy=scene.children[0];assert.ok(proxy.isSkinnedMesh);assert.equal(proxy.geometry,geometry);assert.equal(proxy.material,material);
    assert.equal(proxy.receiveShadow,true);assert.equal(lighting,lightingScene);assert.equal(target,calls++===0?sceneRT:null);
  }},new PerspectiveCamera(),{sceneRT,lightingScene});
  assert.equal(calls,2);assert.equal(target,'saved');assert.equal(object.parent,parent);assert.equal(disposed,0);
  }finally{remove();geometry.dispose();material.dispose();}
});
test('warm factories obey profile filters and retain one owned material until unregister', async () => {
  let made=0,disposed=0,target=null,compiled=0;
  const remove=registerWarm({id:'test-factory',profiles:['T2M'],targets:['post'],factory:()=>{
    made++;const m=new ShaderMaterial();m.addEventListener('dispose',()=>disposed++);return m;
  }});
  const renderer={getRenderTarget:()=>target,setRenderTarget:x=>{target=x;},compileAsync:async()=>{compiled++;}};
  await warmAll(renderer,new PerspectiveCamera(),{profile:'T1'});assert.equal(made,0);
  for(let i=0;i<2;i++)await warmAll(renderer,new PerspectiveCamera(),{profile:{id:'T2M'}});
  assert.equal(made,1);assert.equal(compiled,2);assert.equal(disposed,0);
  remove();remove();assert.equal(disposed,1);
});
