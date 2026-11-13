import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
// The imported bench also exposes a host-only CLI. This gate checks only the
// repository module's presence; no corpus/base/host input is used by these tests.
import {pathHas} from './helpers/env_gate.mjs';
import {cityxPacker,decodeCityxDocument} from '../tools/gfx/cityx_schema.mjs';
import {BufferGeometry,BufferAttribute} from '../lib/three.core.js';

const wireURL=new URL('../js/gfx/cityx/wire.js',import.meta.url);
const w=await import(wireURL.href).catch(e=>{
  if(e.code==='ERR_MODULE_NOT_FOUND'&&e.url===wireURL.href)return {};
  throw e;
});
const types=['Float32Array','Uint8Array','Uint16Array','Uint32Array','Int8Array','Int16Array','Int32Array'];
const typed=(type,size,values,extra={})=>({type,size,data:Buffer.from(new globalThis[type](values).buffer).toString('base64'),...extra});
function fixture(){
  const attrs=Object.fromEntries(types.map((type,i)=>[type,typed(type,2,[0,1,3,7,31,63],{normalized:i%2===0,note:'kept'})]));
  const raw=new Uint32Array([0x80000000,0x7fc12345,0xffc54321,0x3f800000]);
  attrs.bits={type:'Float32Array',size:2,data:Buffer.from(raw.buffer).toString('base64')};
  const entry={id:'same',chunks:[{positions:typed('Float32Array',3,[-2,0,0,2,0,0,0,1,0])}],cardFaces:[{metric:[1,2]}]};
  const input={attrs,again:attrs.Float32Array,lod1:{entries:[entry,entry]},lod2:{entries:[entry]},facesA:{cardFaces:entry.cardFaces},facesB:{cardFaces:entry.cardFaces}};
  const p=cityxPacker(),main=p.document(input),counts=p.counts(),full=p.document({lod1:{entries:[entry,{...entry,id:'new',chunks:[{positions:typed('Float32Array',3,[1,2,3,4,5,6])}]}]},attrs},counts);
  return {input,main,full};
}
async function same(ref,wire){
  const {compareWire}=await import('../tools/gfx/rs2_wire_bench.mjs');
  const result=compareWire(ref,wire);assert.equal(result.ok,true,JSON.stringify(result));return result;
}

test('RS2 wire decodes like decodeCityxDocument',async()=>{
  assert.equal(typeof w.decodeCityxWire,'function','RS2 decodeCityxWire missing');
  const {main,full}=fixture(),r=w.decodeCityxWire(main,{full,impl:'lut'});
  await same(decodeCityxDocument(main),r.main);
  await same(decodeCityxDocument(full,main),r.full);
  assert.equal(r.packed,true);assert.equal(w.CITYX_WIRE_VERSION,'hp.gfx.cityx.wire/1');
  assert.deepEqual(new Uint32Array(r.main.attrs.bits.array.buffer),new Uint32Array([0x80000000,0x7fc12345,0xffc54321,0x3f800000]));
  assert.ok(Object.is(r.main.attrs.bits.array[0],-0));
});

test('RS2 dictionary decode-once, shared buffer/faces, nested and base entries',async()=>{
  const {main,full}=fixture();
  // A nested entry references an existing base entry; entry trees are re-visited.
  full.entries.push({nested:{$entry:0}});full.data.nested={$entry:main.entries.length+full.entries.length-1};
  const r=w.decodeCityxWire(main,{full,impl:'lut'});
  assert.equal(r.stats.decoded,main.buffers.length+full.buffers.length);
  assert.equal(r.stats.buffers,r.stats.decoded);
  assert.equal(r.stats.entries,main.entries.length+full.entries.length);
  assert.equal(r.stats.faces,main.faces.length+full.faces.length);
  assert.equal(r.stats.impl,'lut');
  assert.equal(r.main.attrs.Float32Array,r.main.again);
  assert.equal(r.full.attrs.Float32Array,r.main.attrs.Float32Array);
  assert.equal(r.main.facesA.cardFaces,r.main.facesB.cardFaces);
  assert.equal(r.main.lod1.entries[0].cardFaces,r.full.lod1.entries[0].cardFaces);
  assert.notEqual(r.main.lod1.entries[0],r.main.lod1.entries[1]);
  assert.equal(r.full.nested.nested.chunks[0].positions,r.main.lod1.entries[0].chunks[0].positions);
  for(const key of ['base64','unshuffle','tree','bounds'])assert.ok(r.stats.ms[key]>=0,key);
  await same(decodeCityxDocument(full,main),r.full);
  const unused=structuredClone(main);unused.buffers.push({...unused.buffers[0],data:'!!!!'});
  assert.throws(()=>w.decodeCityxWire(unused),/packing: malformed buffer/);
});

test('RS2 all reference rejection mutations have exact error parity',()=>{
  const {main,full}=fixture();
  const edits=[
    d=>d.base=null,d=>d.base.buffers=-1,d=>d.base.faces=-1,d=>d.base.buffers=.5,d=>d.base.faces='0',
    d=>d.base.buffers++,d=>d.base.faces++,d=>d.base.entries=-1,d=>d.base.entries=.5,d=>d.base.entries=1,
    d=>d.entries={},d=>d.buffers={},d=>d.faces={},
    d=>d.buffers[0].codec='unknown',d=>d.buffers[0].data='!',d=>d.buffers[0].data='AA==',
    d=>d.buffers[0].type='Float64Array',d=>d.buffers[0].size=0,d=>d.buffers[0].size=1.5,
    d=>d.buffers[0]=null,d=>d.buffers[0].data=null,
    ...['$entry','$buffer','$faces'].flatMap(k=>[-1,99999,.5,'0',null].map(i=>d=>d.data={[k]:i})),
    ...['$entry','$buffer','$faces'].map(k=>d=>d.data={[k]:0,extra:1}),
    d=>{d.entries=[{$entry:0}];d.data={$entry:0};},
    d=>{d.entries=[{$entry:1},{$entry:0}];d.data={$entry:0};},
  ];
  for(const [i,edit]of edits.entries()){
    const bad=structuredClone(main);edit(bad);let error;
    try{decodeCityxDocument(bad);}catch(e){error=e;}
    assert.ok(error,'reference mutation '+i+' must reject');
    assert.throws(()=>w.decodeCityxWire(bad,{impl:'lut'}),{name:error.name,message:error.message},'mutation '+i);
  }
  for(const edit of [d=>d.base.faces++,d=>d.base.buffers=-1,d=>d.base.entries=-1,d=>d.entries[0]={$entry:999},d=>d.data={$faces:99999}]){
    const bad=structuredClone(full);edit(bad);let error;try{decodeCityxDocument(bad,main);}catch(e){error=e;}
    assert.ok(error);assert.throws(()=>w.decodeCityxWire(main,{full:bad,impl:'lut'}),{name:error.name,message:error.message});
  }
  assert.throws(()=>w.decodeCityxWire(full),/packing: base dictionary mismatch/);
});

test('RS2 base64 accepts exactly reference syntax including loose tail bits; native equals LUT',async t=>{
  const valid=['','AA==','AB==','A/==','AAA=','AAB=','AA/=', 'AAAA','aB09+/ab','////'];
  const invalid=['A','AA','AAA','AAAAA','A===','====','AA=A','AA==AAAA','AA===','AAAA\n',' AAAA','AA-_','\u0100AAA','AAA\t','AA\r==','AA==\u2028'];
  for(let length=0;length<97;length++)valid.push(Buffer.from(Array.from({length},(_,i)=>(i*79+length)&255)).toString('base64'));
  for(const text of valid){
    assert.deepEqual(w.base64Bytes(text,{impl:'lut'}),Uint8Array.from(Buffer.from(text,'base64')),text);
    assert.deepEqual(w.base64Bytes(text),w.base64Bytes(text,{impl:'lut'}));
    if(w.hasNativeBase64())assert.deepEqual(w.base64Bytes(text,{impl:'native'}),w.base64Bytes(text,{impl:'lut'}));
  }
  for(const text of [...invalid,null,42,{},undefined])assert.throws(()=>w.base64Bytes(text,{impl:'lut'}),/^Error: packing:/,String(text));
  if(!w.hasNativeBase64()){
    t.diagnostic('native base64 unavailable');assert.throws(()=>w.base64Bytes('AAAA',{impl:'native'}),/packing:.*unavailable/);
  }else{
    const {main,full}=fixture();await same(decodeCityxDocument(main),w.decodeCityxWire(main,{full,impl:'native'}).main);
  }
});

test('RS2 validates unused dictionaries but adds no tuple/finite restrictions',async()=>{
  const p=cityxPacker(),main=p.document({position:typed('Float32Array',2,[NaN,-0,1]),empty:typed('Int16Array',3,[])});
  const r=w.decodeCityxWire(main,{impl:'lut'});await same(decodeCityxDocument(main),r.main);
  assert.ok(r.stats.boundsSkipped.some(v=>v.pointer==='/main'&&v.attribute==='position'));
  const doc=structuredClone(main);doc.base.entries=false;
  await same(decodeCityxDocument(doc),w.decodeCityxWire(doc,{impl:'lut'}).main);
  for(const value of [null,0,[],{type:'Uint8Array',size:1,data:'AA=='},{encoding:'other'}])assert.deepEqual(w.decodeCityxWire(value),{packed:false,main:value});
});

test('RS2 unshuffle is aligned, fresh and byte-exact on offset views and arbitrary tuples',async()=>{
  for(const type of types)for(const size of [1,2,3,7,999]){
    const width=globalThis[type].BYTES_PER_ELEMENT,bytes=Uint8Array.from({length:23*width},(_,i)=>(i*73+size*31)&255);
    const d={type,size,data:Buffer.from(bytes).toString('base64')},doc=cityxPacker().document({a:d});
    const packed=Uint8Array.from(Buffer.from(doc.buffers[0].data,'base64')),offset=new Uint8Array(packed.length+3);offset.set(packed,1);
    const array=w.unshuffle(offset.subarray(1,1+packed.length),type,size);
    assert.equal(array.constructor.name,type);assert.equal(array.byteOffset,0);assert.notEqual(array.buffer,offset.buffer);
    assert.deepEqual(new Uint8Array(array.buffer),bytes);
    await same(decodeCityxDocument(doc),w.decodeCityxWire(doc,{impl:'lut',bounds:false}).main);
  }
});

test('RS2 transfer list is unique and structured clone preserves bytes and aliases',async()=>{
  const {main,full}=fixture(),r=w.decodeCityxWire(main,{full,impl:'lut'});
  assert.equal(r.transfer.length,new Set(r.transfer).size);
  assert.equal(r.transfer.length,r.stats.decoded);
  assert.equal(r.stats.bytes,r.transfer.reduce((n,b)=>n+b.byteLength,0));
  for(const b of r.transfer)assert.ok(b instanceof ArrayBuffer);
  const received=structuredClone(r,{transfer:r.transfer});
  assert.equal(r.main.attrs.Float32Array.array.byteLength,0);
  assert.equal(received.main.attrs.Float32Array,received.full.attrs.Float32Array);
  assert.equal(received.main.facesA.cardFaces,received.main.facesB.cardFaces);
  await same(decodeCityxDocument(main),received.main);await same(decodeCityxDocument(full,main),received.full);
});

test('RS2 bounds equal three r186 box center and maximum vertex distance',()=>{
  const shapes={triangle:[-2,.5,0,2,.5,0,0,0,0,0,1,0],point:[1,2,3],empty:[],negative:[-0,0,-0,-2,-3,-4],large:[1e10,1e10,-1e10,-1e10,-1e10,1e10]};
  const input=Object.fromEntries(Object.entries(shapes).map(([key,a])=>[key,{[key==='point'?'position':'positions']:typed('Float32Array',3,a)}]));
  input['a/b~c']={positions:typed('Float32Array',3,shapes.triangle)};
  input.wrong={position:typed('Int16Array',3,[1,2,3])};
  const doc=cityxPacker().document(input),r=w.decodeCityxWire(doc,{impl:'lut'});
  for(const [key,m]of Object.entries(r.main)){
    if(key==='wrong')continue;
    const a=m.position||m.positions,g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(a.array,3));g.computeBoundingBox();g.computeBoundingSphere();
    assert.deepEqual(r.bounds['/main/'+key.replaceAll('~','~0').replaceAll('/','~1')],{min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray(),center:g.boundingSphere.center.toArray(),radius:g.boundingSphere.radius},key);
  }
  assert.equal(r.stats.boundsSkipped.length,1);
  assert.equal(r.bounds['/main/triangle'].radius,2);
  assert.notEqual(r.bounds['/main/triangle'].radius,Math.hypot(2,.5,0),'legacy AABB half diagonal differs');
  const off=w.decodeCityxWire(doc,{impl:'lut',bounds:false});assert.deepEqual(off.bounds,{});assert.equal(off.stats.ms.bounds,0);
});

test('RS2 comparator identifies the first byte and pointer and metadata differences',async()=>{
  const {main}=fixture(),r=w.decodeCityxWire(main,{impl:'lut'}),ref=decodeCityxDocument(main),{compareWire}=await import('../tools/gfx/rs2_wire_bench.mjs');
  const bad=structuredClone(r.main);new Uint8Array(bad.attrs.Float32Array.array.buffer)[2]^=1;
  const diff=compareWire(ref,bad);assert.equal(diff.ok,false);assert.equal(diff.diff.pointer,'/attrs/Float32Array/array');assert.equal(diff.diff.byte,2);
  const meta=structuredClone(r.main);meta.attrs.Float32Array.note='different';assert.equal(compareWire(ref,meta).ok,false);
  const holes=structuredClone(r.main);holes.lod1.entries.length++;
  assert.equal(compareWire(ref,holes).ok,false,'trailing array holes change the tree length');
});

test('RS2 module static bans and inert import',async()=>{
  assert.equal(pathHas(wireURL),true,'RS2 wire source missing');
  const source=fs.readFileSync(wireURL,'utf8');assert.doesNotMatch(source,/[^\x00-\x7f]/);
  assert.doesNotMatch(source,/\b(?:import|Buffer|process|require|fetch|document|window|self|XMLHttpRequest|WebSocket|eval)\b|new\s+Function/);
  // Run a fresh copy with entropy/clock/host globals trapped during evaluation.
  const inert=source.replace(/^export /gm,'');
  const context=vm.createContext({});
  vm.runInContext("for(const key of ['performance','document','window','process','fetch'])Object.defineProperty(globalThis,key,{get(){throw Error(key+' accessed at import')}});Math.random=()=>{throw Error('entropy')};",context);
  vm.runInContext(inert,context,{timeout:1000});
});
