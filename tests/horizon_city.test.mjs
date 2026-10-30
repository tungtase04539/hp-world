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
    const mat=scene.getObjectByName('horizon_ground').material;
    const shader=()=>({uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <alphatest_fragment>\n#include <emissivemap_fragment>'});
    const off=shader();mat.onBeforeCompile(off);assert.equal(off.uniforms.uCityxMask,undefined);assert.equal(mat.customProgramCacheKey(),'horizon-terrain-v1');
    const handoff={uniform:{value:{}},glsl:'float cityxNoise(){return 0.;} float cityxFade(vec2 p){return 0.;}\n'};
    city.setCityxHandoff(handoff);const on=shader();mat.onBeforeCompile(on);
    assert.equal(on.uniforms.uCityxMask,handoff.uniform,'HLOD and detail use the exact same texture uniform');
    assert.match(on.fragmentShader,/if\(cityxNoise\(\)<cityxFade\(vHorizonXZ\)\)discard/);
    city.setCityxHandoff(null);const restored=shader();mat.onBeforeCompile(restored);assert.equal(restored.fragmentShader,off.fragmentShader);assert.equal(mat.customProgramCacheKey(),'horizon-terrain-v1');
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
