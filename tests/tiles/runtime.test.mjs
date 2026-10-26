import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {brotliCompressSync} from 'node:zlib';
import * as THREE from '../../lib/three.module.js';
import {decodeTile} from '../../js/tiles/codec.js';
import {buildTile} from '../../js/tiles/build.js';
import {TileEngine} from '../../js/tiles/engine.js';
import {resolveTileCollisions} from '../../js/tiles/collision.js';
import {encode,decode} from '../../tools/tiles/format.mjs';
const file=new URL('../../js/tiles/runtime.js',import.meta.url);
let source=await fs.readFile(file,'utf8');
source=source.replace("from 'three'",`from '${new URL('../../lib/three.module.js',import.meta.url).href}'`);
for(const name of ['engine','registries','collision','roadnet','policy'])source=source.replace(`from './${name}.js'`,`from '${new URL(`../../js/tiles/${name}.js`,import.meta.url).href}'`);
source=source.replaceAll('import.meta.url',JSON.stringify(file.href));
const {mountTile,createDetailTiles}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const tile={version:1,id:'0_0',bbox:[0,0,250,250],...Object.fromEntries(['roads','sidewalks','kerbs','junctions','buildings','landuse','water','trees','props','labels'].map(k=>[k,[]]))};
test('gzip HPDT decodes without Brotli support and retains length/header guards',async t=>{
 const native=globalThis.DecompressionStream;t.after(()=>globalThis.DecompressionStream=native);
 globalThis.DecompressionStream=class{constructor(codec){assert.equal(codec,'gzip');return new native(codec);}};
 const data=encode(tile,{codec:'gzip'}),ab=()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length);
 assert.deepEqual(decode(data),tile);assert.deepEqual(await decodeTile(ab()),tile);
 data.writeUInt32LE(1,8);await assert.rejects(decodeTile(ab()),/length/);
 data.writeUInt16LE(99,6);await assert.rejects(decodeTile(ab()),/header/);
});
test('HPDT Brotli matches producer, rejects corrupt lengths/header',async()=>{
 const raw=Buffer.from(JSON.stringify(tile)),h=Buffer.alloc(12);h.write('HPDT');h.writeUInt16LE(1,4);h.writeUInt16LE(1,6);h.writeUInt32LE(raw.length,8);
 const buf=Buffer.concat([h,brotliCompressSync(raw)]);const ab=()=>buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length);
 assert.deepEqual(await decodeTile(ab()),tile);buf.writeUInt32LE(1,8);await assert.rejects(decodeTile(ab()),/length/);await assert.rejects(decodeTile(new ArrayBuffer(0)),/header/);
});
test('default off performs no network/worker work',async()=>{
 const api=createDetailTiles({scene:new THREE.Scene(),tier:1});assert.equal(api.enabled,false);await api.start();assert.equal(api.state,'disabled');api.dispose();
});
test('mount releases every geometry, material and instance buffer owner',()=>{
 const data=buildTile({...tile,buildings:[{p:[[240,0],[260,0],[260,10],[240,10]],holes:[],height:8}],trees:[{at:[20,20]}]});
 const scene=new THREE.Scene(),resource=mountTile(scene,'0_0',data,0);let geometries=0,materials=0,instances=0;
 scene.traverse(o=>{if(o.geometry)o.geometry.addEventListener('dispose',()=>geometries++);if(o.material)o.material.addEventListener('dispose',()=>materials++);if(o.isInstancedMesh)o.addEventListener('dispose',()=>instances++);});
 for(const mesh of data.meshes)for(let i=0;i<mesh.positions.length;i+=3)assert(mesh.positions[i]>=0&&mesh.positions[i]<=250);
 resource.dispose();assert.equal(scene.children.length,0);assert.equal(geometries,3);assert.equal(materials,3);assert.equal(instances,1);
});
test('updating pose while load in flight does not enqueue duplicate owner',async()=>{
 let finish,mounts=0,disposed=0;
 const e=new TileEngine({index:{'0_0':{}},load:()=>new Promise(r=>finish=r),mount:()=>{mounts++;return{dispose(){disposed++;}};}});
 e.update({x:0,z:0});e.update({x:1,z:0});finish({bytes:1,triangles:1});await new Promise(r=>setImmediate(r));assert.equal(mounts,1);assert.equal(e.pending,null);e.dispose();assert.equal(disposed,1);
});
test('collision respects courtyard holes and releases with stores',()=>{
 const b={id:'b',y:2,height:10,footprint:[[0,0],[20,0],[20,20],[0,20]],holes:[[[5,5],[15,5],[15,15],[5,15]]]};
 const stores={collision:new Map([['0_0',[b]]])},p={x:10,z:10,y:2};resolveTileCollisions(stores,p);assert.deepEqual(p,{x:10,z:10,y:2});
 const q={x:1,z:1,y:2};resolveTileCollisions(stores,q);assert(q.x<0||q.z<0);
});
test('opt-in runtime reuses worker, gates unloaded borders and aborts obsolete jobs',async t=>{
 const saved={location:globalThis.location,Worker:globalThis.Worker,fetch:globalThis.fetch};t.after(()=>Object.assign(globalThis,saved));
 globalThis.location={search:'?tiles=1'};const workers=[];
 globalThis.Worker=class {constructor(){this.jobs=[];this.terminated=false;workers.push(this);}postMessage(data){this.jobs.push(data);}terminate(){this.terminated=true;}};
 const entries=Object.fromEntries(['8_0','12_0'].map(id=>[id,{bytes:100,sha256:'a'.repeat(64)}]));
 globalThis.fetch=async()=>({ok:true,json:async()=>entries});
 const api=createDetailTiles({scene:new THREE.Scene(),tier:0,indexURL:new URL('http://fixture/tiles/index.json')});await api.start();
 api.update({x:2125,z:125},.3);assert.equal(workers.length,1);assert.equal(api.canEnter(2125,125),false);
 const first=workers[0].jobs[0];workers[0].onmessage({data:{id:first.id,result:{id:'8_0',bytes:1,triangles:0,meshes:[],instances:[],collisions:[],layers:{}}}});
 await new Promise(r=>setImmediate(r));assert.equal(api.canEnter(2125,125),true);assert.equal(api.canEnter(2250,125),false);
 api.update({x:3125,z:125},.3);assert.equal(workers.length,1,'worker reused');assert.equal(api.registry.stores.roadnet.has('8_0'),false);
 api.update({x:10000,z:0},.3);await new Promise(r=>setImmediate(r));assert.equal(workers[0].terminated,true);assert.equal(api.engine.pending,null);api.dispose();assert.equal(api.registry.stores.roadnet.size,0);
});
