import test from 'node:test';
import assert from 'node:assert/strict';
import { registerWarm, listWarm, warmAll, createWarmupDiagnostics } from '../js/gfx/warmup.js';
import { ShaderMaterial, PerspectiveCamera } from 'three';
test('X0d registry compiles with each correct target and releases temporary geometry',async()=>{
 const mat=new ShaderMaterial(),calls=[],targets={sceneRT:{name:'scene'},postRT:{name:'post'}};let target={name:'previous'},disposed=0;
 const remove=registerWarm({id:'test:targets',material:mat,targets:['scene','post','screen']});
 const renderer={getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},async compileAsync(s){calls.push(target?.name??'screen');s.children[0].geometry.addEventListener('dispose',()=>disposed++);},info:{programs:[]}};
 assert.ok(listWarm().some(e=>e.id==='test:targets'));await warmAll(renderer,new PerspectiveCamera(),targets);
 assert.deepEqual(calls,['scene','post','screen']);assert.equal(target.name,'previous');assert.ok(disposed>0);remove();mat.dispose();
});
test('X0d warm diagnostics compare cache keys without assuming stable program indices',()=>{
 const renderer={info:{programs:[{cacheKey:'a',name:'a'}]}},d=createWarmupDiagnostics(renderer),s=d.snapshot();
 renderer.info.programs.unshift({cacheKey:'b',name:'b'});assert.deepEqual(d.since(s).map(p=>p.cacheKey),['b']);
});

test('X0d warm factory survives for program ownership and unregister disposes it',async()=>{
 let created=0,released=0,geometryReleased=0,target='original';
 const remove=registerWarm({id:'test:factory',factory(){created++;const m=new ShaderMaterial();m.addEventListener('dispose',()=>released++);return m;},targets:['post'],profiles:['T1']});
 const renderer={getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},async compileAsync(s){s.children[0].geometry.addEventListener('dispose',()=>geometryReleased++);},info:{programs:[]}};
 await warmAll(renderer,new PerspectiveCamera(),{postRT:'post',profile:'T3'});assert.equal(created,0);
 await warmAll(renderer,new PerspectiveCamera(),{postRT:'post',profile:'T1'});await warmAll(renderer,new PerspectiveCamera(),{postRT:'post',profile:'T1'});
 assert.equal(created,1);assert.equal(released,0);assert.equal(geometryReleased,2);assert.equal(target,'original');remove();assert.equal(released,1);
});
test('X0d warm rejection restores target and frees temporary geometry',async()=>{
 let target='original',disposed=0;const material=new ShaderMaterial(),remove=registerWarm({id:'test:reject',material,targets:['scene']});
 const renderer={getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},compileAsync(s){s.children[0].geometry.addEventListener('dispose',()=>disposed++);return Promise.reject(Error('compile failed'));}};
 try {await assert.rejects(warmAll(renderer,new PerspectiveCamera(),{sceneRT:'scene'}),/compile failed/);assert.equal(target,'original');assert.equal(disposed,1);}finally{remove();material.dispose();}
});
