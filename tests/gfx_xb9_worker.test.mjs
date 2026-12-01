import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as THREE from '../lib/three.module.js';
import { CACHE_VERSION, geometryPacketKey, sourceHash, validGeometryPacket, hydrateGeometry, publishLandmark } from '../js/lm/idle_build.js';
const f={ox:0,oz:0,th:0,y0:0},p=new Float32Array([0,0,0,1,0,0,0,1,0]),i=new Uint16Array([0,1,2]);
const old={p,n:new Float32Array([0,0,1,0,0,1,0,0,1]),c:new Float32Array(9).fill(.5),u:new Float32Array(6),i,mk:'flat',bk:'core',frame:f,nearR:20,material:0,sphere:[.5,.5,0,1]};
const g={p,n:old.n,u:old.u,t:old.c,l:new Uint16Array(3),a:new Uint8Array([0,2,0,0,0,2,0,0,0,2,0,0]),i,bk:'core',frame:f,nearR:20,pool:'albedo:512x512',kind:'opaque',sphere:old.sphere};
const plan={solids:[],colliders:[],plants:[],info:{}};
const packet=()=>({name:'test',plan,buffers:[old],materials:[{id:0,key:'kit:flat',json:new THREE.MeshLambertMaterial({vertexColors:true}).toJSON(),textures:{}}],tris:1});
const exhaust=iterator=>{let r;do{r=iterator.next();}while(!r.done);return r.value;};
test('XB9 packet v2 cache keys include flag, profile, catalogue and slot map',async()=>{
 assert.equal(CACHE_VERSION,2);const key='plan';const a={v:1,profile:'T1',catalogSha:'a',rows:{a:{layer:0}}};
 assert.equal(await geometryPacketKey(key),key);const on=await geometryPacketKey(key,a);assert.notEqual(on,key);
 for(const b of [{...a,profile:'T3'},{...a,catalogSha:'b'},{...a,rows:{a:{layer:1}}}])assert.notEqual(await geometryPacketKey(key,b),on);
});
test('XB9 validates legacy, mixed and all-converted packets; rejects mutated gfx data',()=>{
 assert.equal(validGeometryPacket(packet()),true);const converted={...packet(),buffers:[],materials:[],gfx:[g]};assert.equal(validGeometryPacket(converted),true);
 assert.equal(validGeometryPacket({...packet(),gfx:[g],tris:2}),true);
 const mutations=[x=>x.gfx[0].l=new Uint16Array(2),x=>x.gfx[0].t[0]=NaN,x=>x.gfx[0].u=new Float32Array(3),x=>x.gfx[0].a=new Uint8Array(3),x=>x.gfx[0].i[2]=99,x=>x.gfx[0].sphere[3]=-1,x=>x.gfx[0].sphere='bad!',x=>x.gfx[0].pool='',x=>x.gfx[0].kind='bad',x=>x.gfx[0].bk='bad',x=>x.gfx[0].frame.ox=Infinity,x=>x.tris=2,x=>x.gfx={}];
 for(const mutate of mutations){const x=structuredClone(converted);mutate(x);assert.equal(validGeometryPacket(x),false);}
});
test('XB9 hydrate null preserves legacy material/cache/names and BufferAttribute views',()=>{
 const cache=new Map(),x=packet(),world={facadeMats:[]};const a=exhaust(hydrateGeometry(x,THREE,cache,world,null))[0];
 assert.equal(a.name,'lmp_test_flat');assert.equal(a.geometry.attributes.position.array,p);assert.equal(a.geometry.attributes.color.array,old.c);assert.equal(a.geometry.index.array,i);
 assert.equal(a.material,cache.get('kit:flat'));assert.equal(a.material.isMeshLambertMaterial,true);assert.equal(a.castShadow,true);assert.equal(a.receiveShadow,true);assert.deepEqual(Object.keys(a.geometry.attributes).sort(),['color','normal','position','uv']);
 const b=exhaust(hydrateGeometry(x,THREE,cache,world))[0];assert.equal(a.material,b.material);assert.deepEqual(a.toJSON().geometries[0].data,b.toJSON().geometries[0].data);
});
test('XB9 hydrate gfx uses views, explicit prepare and never fade-clones XB3 material',()=>{
 const material=new THREE.MeshStandardMaterial({vertexColors:true});let prepared=0;
 const lib={material:(pool,kind)=>{assert.equal(pool,g.pool);assert.equal(kind,'opaque');return material;},prepare(geo){prepared++;geo.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(9).fill(255),3,true));}};
 const meshes=exhaust(hydrateGeometry({...packet(),buffers:[],materials:[],gfx:[g]},THREE,new Map(),{},lib));assert.equal(meshes.length,1);assert.equal(prepared,1);
 const m=meshes[0];assert.match(m.name,/^lmp_test_gfx_opaque/);assert.equal(m.geometry.attributes.gfxTint.array,g.t);assert.equal(m.geometry.attributes.gfxLayer.array,g.l);assert.equal(m.geometry.attributes.gfxAux.array,g.a);assert.equal(m.material,material);
 material.clone=()=>{throw Error('must not clone converted material');};const original=globalThis.__hp,originalDocument=globalThis.document;globalThis.document={getElementById:()=>({classList:{contains:()=>true}})};
 globalThis.__hp={camera:new THREE.PerspectiveCamera(),THREE};globalThis.__hp.camera.position.z=3;globalThis.__hp.camera.updateMatrixWorld();
 publishLandmark(new THREE.Scene(),meshes,{farHideList:[]},{late:true,raf:fn=>fn(0)});assert.equal(m.material,material);globalThis.__hp=original;globalThis.document=originalDocument;
});
test('XB9 actual worker plan/build never cross-serves a cached packet with another descriptor',async()=>{
 const source=fs.readFileSync(new URL('../js/lm/idle_build.js',import.meta.url),'utf8');
 const start=source.indexOf('  async function build(name'),end=source.indexOf('  let chain=',start),body=source.slice(start,end);
 const off={...packet(),tag:'off'},on={...packet(),buffers:[],materials:[],gfx:[g],tag:'on'};const desc={v:1,profile:'T1',rows:{}};
 const key='plan',onKey=await geometryPacketKey(key,desc),store=new Map([[key,off],[onKey,on]]);
 const state={plans:new Map([['test',{key,data:{},plan}]]),packets:new Map([['test',off]]),cache:{stats:{},get:async k=>store.get(k),put:async()=>{throw Error('unexpected rebuild');}}};
 const build=vm.runInNewContext(body+'\nbuild',{state,geometryPacketKey,performance,context(){throw Error('unexpected rebuild');}});
 assert.equal((await build('test',desc)).tag,'on');state.packets.set('test',on);assert.equal((await build('test',null)).tag,'off');
});
test('XB9 worker signature explicitly hashes converter source only on activation',async()=>{
 const source=fs.readFileSync(new URL('../js/lm/idle_build.js',import.meta.url),'utf8');
 assert.match(source,/fetchSource\([^\n]*convert\.js/);assert.match(source,/async function enableGfx\(/);
 const signature=source.slice(source.indexOf('  async function enableGfx('),source.indexOf('  function context('));
 const sources=new Map([['worker','old']]);let converter='converter-v1';const state={cache:{close(){}},signature:'old'};
 class URLStub extends URL{};
 const run=vm.runInNewContext(signature.replaceAll('import.meta.url','idleURL')+'\nenableGfx',{URL:URLStub,idleURL:'file:///work/repo/js/lm/idle_build.js',state,sources,sourceHash,fetchSource:async url=>{sources.set(url,converter);return converter;},openGeometryCache:async()=>({close(){}}),loadConverter:async()=>({convertLandmarkBuffers(){}})});
 await run();const a=state.signature;state.converter=null;converter='converter-v2';await run();assert.notEqual(a,state.signature);
});
test('XB9 disabled flag guard uses X0d parser before importing the landmark material entry',()=>{
 const source=fs.readFileSync(new URL('../js/lm/index.js',import.meta.url),'utf8');
 const start=source.indexOf('  let xb9=null;'),end=source.indexOf('  let worker = _worker;',start),guard=source.slice(start,end);
 assert.match(guard,/parseGfx2/);assert.ok(guard.indexOf("has('materials')")<guard.indexOf("../gfx/lm/index.js"));
 assert.ok(!source.split('export async function buildProcLandmarks')[0].includes('../gfx/'),'no new static gfx edge');
});
