import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  HORIZON_FOG_BAND,HORIZON_RING_BOUNDS,HORIZON_SECTOR_COUNT,
  horizonFogAlpha,horizonGroupKey,horizonResidentTiles,horizonRing,horizonRingCount,horizonSector
} from '../js/horizon_policy.js';
import * as THREE from '../lib/three.module.js';
import { clearHorizonTileCache, decodeHorizonTile, ensureHorizonTile, mergeHorizonBuffers } from '../js/horizon_worker.js';

const tile=(x,z)=>({x,z,file:`${x}_${z}.bin.gz`});

test('sample tiles have stable ring and compass-sector ownership',()=>{
  assert.deepEqual(HORIZON_RING_BOUNDS,[0,800,1600,2400,5200]);
  assert.equal(HORIZON_SECTOR_COUNT,8);
  assert.equal(horizonRing(707.106),0);
  assert.equal(horizonRing(1500),1);
  assert.equal(horizonRing(2399.9),2);
  assert.equal(horizonRing(2400),2);
  assert.equal(horizonRing(2400.1),3);
  assert.equal(horizonSector(0,1),0,'north');
  assert.equal(horizonSector(1,0),2,'east');
  assert.equal(horizonSector(0,-1),4,'south');
  assert.equal(horizonSector(-1,0),6,'west');
  assert.equal(horizonGroupKey(2,6),'r2s6');
});

test('a complete TIER 3 resident set is at most four rings by eight sectors',()=>{
  const tiles=[];
  for(let z=-8;z<=8;z++)for(let x=-8;x<=8;x++)tiles.push(tile(x,z));
  const resident=horizonResidentTiles(tiles,0,0,0,3),groups=new Set(resident.map(t=>t.group));
  assert.equal(horizonRingCount(3),4);
  assert.ok(resident.length<=64,'legacy resident tile cap is retained');
  assert.ok(groups.size<=4*HORIZON_SECTOR_COUNT);
  assert.ok(resident.length>=32,'the fixture keeps the full resident tile set');
});

test('TIER 1 drops the outer ring past 2400 m and TIER 0 keeps ring zero',()=>{
  const tiles=[tile(0,0),tile(1,0),tile(2,0),tile(-3,0),tile(0,2),tile(0,3)];
  const tier1=horizonResidentTiles(tiles,0,0,0,1);
  assert.ok(tier1.every(t=>t.d<=2400&&t.ring<3));
  assert.ok(tier1.every(t=>t.key!=='2_0'&&t.key!=='-3_0'&&t.key!=='0_2'&&t.key!=='0_3'));
  const tier0=horizonResidentTiles(tiles,0,0,0,0);
  assert.ok(tier0.every(t=>t.ring===0&&t.d<800));
});

test('the TIER 1 cut dissolves through the shared fog band',()=>{
  assert.equal(horizonFogAlpha(HORIZON_FOG_BAND.start,1),1);
  assert.equal(horizonFogAlpha((HORIZON_FOG_BAND.start+HORIZON_FOG_BAND.end)/2,1),.5);
  assert.equal(horizonFogAlpha(HORIZON_FOG_BAND.end,1),0);
  assert.equal(horizonFogAlpha(HORIZON_FOG_BAND.end,3),1);
});

function packedTile({x=0,y=0,z=0,normal=[0,0,127],color=[180,150,120]}={}){
  const b=new ArrayBuffer(4+18),view=new DataView(b);view.setUint32(0,1,true);
  new Float32Array(b,4,3).set([x,y,z]);
  new Int8Array(b,4+12,3).set(normal);new Uint8Array(b,4+15,3).set(color);return b;
}

test('worker merge preserves authored normals/colours, translates cells, and marks core vertices',()=>{
  const a=packedTile({x:1,y:2,z:3}),b=packedTile({x:-4,y:5,z:-6,normal:[-7,8,9],color:[20,30,40]});
  const result=mergeHorizonBuffers([
    {key:'1_0',n:1,b:a,x:1,z:0,core:false},
    {key:'core',n:1,b,x:0,z:0,core:true}
  ]);
  assert.equal(result.n,2);
  assert.deepEqual([...new Float32Array(result.b,4,6)],[1001,2,3,-4,5,-6]);
  assert.deepEqual([...new Int8Array(result.b,4+2*12,6)],[0,0,127,-7,8,9]);
  assert.deepEqual([...new Uint8Array(result.b,4+2*15,6)],[180,150,120,20,30,40]);
  assert.deepEqual([...result.core],[0,1]);
});

test('worker caches decoded source buffers and rejects malformed payloads',async t=>{
  const oldFetch=globalThis.fetch;clearHorizonTileCache();let requests=0;
  const payload=packedTile({x:0,y:0,z:0});
  globalThis.fetch=async(url)=>url==='bad'?{ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}:{ok:true,arrayBuffer:async()=>{requests++;return payload;}};
  t.after(()=>{globalThis.fetch=oldFetch;clearHorizonTileCache();});
  const first=await ensureHorizonTile({key:'cache',url:'tile',x:0,z:0});
  const second=await ensureHorizonTile({key:'cache',url:'tile',x:0,z:0});
  assert.equal(requests,1);assert.strictEqual(first.b,second.b);
  await assert.rejects(()=>decodeHorizonTile({key:'bad',url:'bad',x:0,z:0}),/Invalid HLOD buffer/);
});

test('runtime publishes complete merged groups atomically, shares one atlas material, and settles without re-merging',async t=>{
  const base=new URL('../js/horizon_city.js',import.meta.url);let source=await fs.readFile(base,'utf8');
  source=source.replace("import { TIER } from './device.js';",'const TIER=3;')
    .replace("import { ASSET_SRC, ASSETS_SHA } from './assets.js';","const ASSET_SRC='local', ASSETS_SHA='test';")
    .replaceAll("from 'three'",`from '${new URL('../lib/three.module.js',import.meta.url).href}'`)
    .replaceAll("from './horizon_policy.js'",`from '${new URL('../js/horizon_policy.js',import.meta.url).href}'`)
    .replace("import { mergeHorizonSilhouettes } from './horizon_silhouette.js';",'const mergeHorizonSilhouettes=()=>({mesh:null,remainder:[]});')
    .replaceAll('import.meta.url',JSON.stringify(base.href));
  const {createHorizonCity}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const old={fetch:globalThis.fetch,Worker:globalThis.Worker,document:globalThis.document,load:THREE.TextureLoader.prototype.loadAsync};
  const workers=[];globalThis.document={baseURI:'http://localhost:9794/index.html'};
  globalThis.fetch=async()=>({ok:true,json:async()=>({bounds:[0,0,1000,1000],tiles:[
    {x:1,z:0,file:'1_0.bin.gz'},{x:0,z:1,file:'0_1.bin.gz'}],files:[]})});
  globalThis.Worker=class{constructor(){this.sent=[];workers.push(this);}postMessage(m){this.sent.push(m);}terminate(){this.terminated=true;}};
  THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
  t.after(()=>{Object.assign(globalThis,old);THREE.TextureLoader.prototype.loadAsync=old.load;});
  const scene=new THREE.Scene(),city=createHorizonCity(scene,{});await city.start();const worker=workers[0];
  worker.onmessage({data:{kind:'terrain',pos:new Float32Array([0,0,0,1,0,0,0,0,1]),uv:new Float32Array(6),index:new Uint32Array([0,1,2])}});
  const camera={position:{x:0,y:4,z:0}};city.update(camera,0,1);assert.equal(worker.sent.length,2);const job=worker.sent[1];assert.equal(job.kind,'merge');
  const groups=job.entries.map(entry=>{const merged=mergeHorizonBuffers([{...entry,n:1,b:packedTile(),core:false}]);return {key:entry.group,ring:entry.ring,sector:entry.sector,n:merged.n,b:merged.b,core:merged.core};});
  worker.onmessage({data:{kind:'merged',groups,tiles:job.entries.map(e=>e.key)}});
  const holder=scene.getObjectByName('horizon_hlod');assert.ok(holder);assert.equal(holder.children.length,groups.length);assert.ok(city.stats().groups<=32);assert.equal(city.stats().drawCalls,holder.children.length);
  assert.equal(new Set(holder.children.map(mesh=>mesh.material)).size,1);assert.equal(holder.children[0].material.map.image.width,4);
  const shader={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <alphatest_fragment>\n#include <emissivemap_fragment>'};holder.children[0].material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/aHorizonCore/);assert.match(shader.fragmentShader,/uHorizonCameraXZ/);assert.match(shader.fragmentShader,/1\.-uHorizonTier1\*smoothstep/);
  const sent=worker.sent.length;city.update(camera,0,1);assert.equal(worker.sent.length,sent,'a settled residency must not be rebuilt every half second');
  city.update({position:{x:1000,y:4,z:0}},0,1);assert.equal(worker.sent.length,sent+1,'a changed ring-sector assignment schedules one replacement');
});
