import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as THREE from '../lib/three.module.js';
const base=new URL('../js/horizon_city.js',import.meta.url);
let source=await fs.readFile(base,'utf8');
source=source.replace("import { TIER } from './device.js';",'const TIER=0;')
  .replace("import { ASSET_SRC, ASSETS_SHA } from './assets.js';","const ASSET_SRC='local', ASSETS_SHA='test';")
  .replaceAll("from 'three'",`from '${new URL('../lib/three.module.js',import.meta.url).href}'`)
  .replaceAll("from './horizon_policy.js'",`from '${new URL('../js/horizon_policy.js',import.meta.url).href}'`)
  .replaceAll("from './horizon_silhouette.js'",`from '${new URL('../js/horizon_silhouette.js',import.meta.url).href}'`)
  .replaceAll('import.meta.url',JSON.stringify(base.href));
const {createHorizonCity}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

test('resident detail bounds mask the HLOD terrain as well as buildings',async t=>{
 const saved={fetch:globalThis.fetch,Worker:globalThis.Worker,document:globalThis.document,location:globalThis.location,load:THREE.TextureLoader.prototype.loadAsync};
 t.after(()=>{for(const k of ['fetch','Worker','document','location'])globalThis[k]=saved[k];THREE.TextureLoader.prototype.loadAsync=saved.load;});
 globalThis.location={search:'?tiles=1'};globalThis.document={baseURI:'http://localhost/'};
 globalThis.fetch=async()=>({ok:true,json:async()=>({bounds:[0,0,1,1],tiles:[],files:[]})});
 let worker;globalThis.Worker=class{constructor(){worker=this;}postMessage(){}terminate(){}};
 THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
 const scene=new THREE.Scene(),city=createHorizonCity(scene,{});await city.start();
 worker.onmessage({data:{kind:'terrain',pos:new Float32Array([0,0,0,1,0,0,0,0,1]),uv:new Float32Array(6),index:new Uint32Array([0,1,2])}});
 const terrain=scene.getObjectByName('horizon_ground'),shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <alphatest_fragment>'};
 terrain.material.onBeforeCompile(shader);city.setDetailTiles(['8_3']);
 assert.equal(shader.uniforms.uDetailCount.value,1);
 assert.deepEqual(shader.uniforms.uDetailBounds.value[0].toArray(),[2000,750,2250,1000]);
 assert.match(shader.fragmentShader,/length\(vHorizonXZ\)>=1600/);
 city.setDetailTiles([]);assert.equal(shader.uniforms.uDetailCount.value,0,'unload restores the fallback ground');
});
test('startup recovers manifest, texture and terrain failures with bounded backoff; fatal worker releases queue',async t=>{
  const originals={fetch:globalThis.fetch,Worker:globalThis.Worker,document:globalThis.document,performance:globalThis.performance,load:THREE.TextureLoader.prototype.loadAsync};
  t.after(()=>{Object.assign(globalThis,{fetch:originals.fetch,Worker:originals.Worker,document:originals.document,performance:originals.performance});THREE.TextureLoader.prototype.loadAsync=originals.load;});
  for(const failure of ['manifest','texture','terrain','fatal']){
    let now=0,fetches=0,loads=0,disposed=0;const workers=[],urls=[];
    globalThis.performance={now:()=>now};globalThis.document={baseURI:'http://localhost:9794/index.html'};
    globalThis.fetch=async()=>{fetches++;if(failure==='manifest'&&fetches===1)throw Error('503');return {ok:true,json:async()=>({bounds:[0,0,1,1],core:{file:'core.bin.gz'},tiles:failure==='fatal'?[]:[{x:2,z:0,file:'2_0.bin.gz'}],files:[]})};};
    globalThis.Worker=class {constructor(){this.sent=[];workers.push(this);}postMessage(m){this.sent.push(m);}terminate(){this.terminated=true;}};
    THREE.TextureLoader.prototype.loadAsync=async url=>{urls.push(url);loads++;if(failure==='texture'&&loads===1)throw Error('texture 503');const texture=new THREE.Texture();texture.addEventListener('dispose',()=>disposed++);return texture;};
    const scene=new THREE.Scene(),detail=new THREE.Mesh();detail.name='street_detail';scene.add(detail);
    const city=createHorizonCity(scene,{}),camera={position:{x:0,y:0,z:0}};
    await city.start();
    if(failure==='terrain')workers.at(-1).onmessage({data:{error:'Cover 503'}});
    if(failure==='fatal')workers.at(-1).onerror({message:'worker crashed'});
    assert.equal(city.stats().state,'error',failure);assert.equal(city.stats().pending,0);
    if(failure==='terrain'||failure==='fatal'){assert.equal(disposed,1);assert.equal(workers[0].terminated,true);}
    await city.start();assert.equal(fetches,1,'backoff prevents immediate restart');
    now=3999;city.update(camera);assert.equal(fetches,1,'automatic retry respects backoff');
    now=10000;city.update(camera);await new Promise(resolve=>setImmediate(resolve));
    const worker=workers.at(-1),terrain=worker.sent[0];assert.equal(terrain.step,400);assert.match(terrain.url,/assets_lite/);assert.match(urls.at(-1),/assets_lite/);assert.equal(city.stats().limit,24);
    worker.onmessage({data:{kind:'terrain',pos:new Float32Array([0,0,0,1,0,0,0,0,1]),uv:new Float32Array(6),index:new Uint32Array([0,1,2])}});
    assert.equal(city.ready,true,failure);
    if(failure==='fatal')camera.position.y=1300;
    city.update(camera,0,1);assert.equal(worker.sent.length,2);
    assert.equal(worker.sent[1].key,failure==='fatal'?'core':'2_0');
    worker.onerror({message:'fatal after ready'});assert.equal(worker.terminated,true);assert.equal(city.stats().pending,0);
    now=20000;city.update(camera,0,1);assert.equal(workers.at(-1).sent.length,1,'replacement worker retries lost tile');
    workers.at(-1).onerror({message:'second crash'});workers.at(-1).onerror({message:'third crash'});
    const countWorkers=workers.length;now=100000;city.update(camera,0,1);
    assert.equal(workers.length,countWorkers,'fatal worker replacement is bounded');assert.equal(city.stats().pending,0);assert.equal(city.ready,true);
    camera.position.y=0;city.update(camera,0,1);
    assert.equal(detail.visible,true,'street details restore after worker retries are exhausted');
  }
  let now=0,count=0;globalThis.performance={now:()=>now};globalThis.fetch=async()=>{count++;throw Error('offline');};
  const city=createHorizonCity(new THREE.Scene(),{});
  for(let i=0;i<10;i++){now+=100000;await city.start();city.update({position:{x:0,y:0,z:0}});}
  assert.equal(count,3,'persistent failure stops after three attempts');
});
