import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { convertLandmarkBuffers } from '../js/gfx/lm/convert.js';

const key='kit:stucco';
const bucket=(changes={})=>({key,mk:'stucco',bk:'core',frame:{ox:10,oz:20,th:.4,y0:2},nearR:200,
 p:[0,0,0,2,0,0,0,2,0],n:[0,0,1,0,0,1,0,0,1],c:[.2,.3,.4,.4,.5,.6,.6,.7,.8],u:[0,0,.5,0,0,.5],i:[0,1,2],...changes});
const descriptor=(changes={})=>({v:1,profile:'T3',catalogSha:'fixture',rows:{[key]:{
 row:'fixture',pool:'albedo:512x512',kind:'opaque',layer:7,typLin:[.5,.25,.2],tile:4,...changes}}});
function rejects(b,field,gfx=descriptor(),convert=convertLandmarkBuffers){
 const before=structuredClone({b,gfx});
 assert.throws(()=>convert([b],gfx),error=>{
  assert.equal(error.name,'Error');
  assert.ok(error.message.includes(b.key),error.message);
  assert.match(error.message,new RegExp(`\\b${field.replaceAll('.','\\.')}\\b`));
  return true;
 });
 assert.deepEqual({b,gfx},before,'failure leaves the packet and descriptor untouched');
}
function freeze(value){
 if(value&&typeof value==='object'){for(const v of Object.values(value))freeze(v);Object.freeze(value);}
 return value;
}
function allocationProbe(){
 let allocations=0;
 const globals=Object.fromEntries([Float32Array,Uint8Array,Uint16Array,Uint32Array].map(Type=>[Type.name,new Proxy(Type,{
  construct(target,args){allocations++;return new target(...args);}
 })]));
 const source=readFileSync(new URL('../js/gfx/lm/convert.js',import.meta.url),'utf8')
  .replace('export function convertLandmarkBuffers','function convertLandmarkBuffers');
 return {convert:vm.runInNewContext(source+'\nconvertLandmarkBuffers',globals),count:()=>allocations};
}

test('NX251 first rejects a selected three-vertex packet with index 500 before wrapping',()=>{
 rejects(bucket({i:[0,1,500]}),'i');
});
test('NX251 rejects selected near metadata even when only th is NaN',()=>{
 const b=bucket({bk:'near'});b.frame.th=NaN;rejects(b,'frame.th');
});
test('NX251 rejects negative, fractional, nonfinite and unsafe ordinary-array indices',()=>{
 for(const index of [-1,.5,NaN,Infinity,-Infinity,Number.MAX_SAFE_INTEGER+1,2**32+1]){
  rejects(bucket({i:[0,index,2]}),'i');
 }
});
test('NX251 rejects incomplete triangles and missing or unsupported index arrays',()=>{
 for(const i of [[0],[0,1],[0,1,2,0],undefined,null,'012',{0:0,1:1,2:2,length:3},
  new DataView(new ArrayBuffer(12)),new BigInt64Array([0n,1n,2n]),[0,,2]])rejects(bucket({i}),'i');
});
test('NX251 validates each selected attribute array, exact length and finite numeric components',()=>{
 for(const field of ['p','n','c','u']){
  const original=bucket()[field];
  for(const value of [undefined,null,'invalid',{length:original.length},
   new DataView(new ArrayBuffer(original.length*4)),new BigInt64Array(original.length),
   original.slice(1),[...original,0]])rejects(bucket({[field]:value}),field);
  for(const value of [NaN,Infinity,-Infinity,'1',undefined,1n]){
   const a=[...original];a[1]=value;rejects(bucket({[field]:a}),field);
  }
  const sparse=[...original];delete sparse[1];rejects(bucket({[field]:sparse}),field);
 }
 for(const p of [[],[0],[0,0],[0,0,0,0]])rejects(bucket({p}),'p');
});
test('NX251 supports ordinary arrays and numeric typed arrays without changing payload bytes',()=>{
 const source=bucket(),expected=convertLandmarkBuffers([source],descriptor());
 for(const Type of [Float32Array,Float64Array,Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array]){
  const b=bucket({p:new Type(source.p),n:new Type(source.n),i:new Type(source.i)});
  // Use exactly representable values to compare all supported attribute containers.
  b.c=new Type(9).fill(1);b.u=new Type([0,0,1,0,0,1]);
  const before=structuredClone(b),r=convertLandmarkBuffers([b],descriptor());
  assert.deepEqual(r,convertLandmarkBuffers([{...b,p:[...b.p],n:[...b.n],c:[...b.c],u:[...b.u],i:[...b.i]}],descriptor()));
  assert.deepEqual(r.gfx[0].p,expected.gfx[0].p);assert.deepEqual(b,before);
 }
});
test('NX251 rejects Float32 position/normal overflow and UV/tint scaling overflow',()=>{
 for(const field of ['p','n']){
  const a=bucket()[field];a[0]=Number.MAX_VALUE;rejects(bucket({[field]:a}),field);
 }
 const u=bucket().u;u[0]=1e38;rejects(bucket({u}),'u');
 const c=bucket().c;c[0]=2e38;rejects(bucket({c}),'t');
 rejects(bucket(),'u',descriptor({tile:Number.MAX_VALUE}));
 rejects(bucket(),'t',descriptor({typLin:[Number.MIN_VALUE,.25,.2]}));
 for(const value of [0,-1,NaN,Infinity]){
  rejects(bucket(),'row.tile',descriptor({tile:value}));
  rejects(bucket(),'row.typLin',descriptor({typLin:[value,.25,.2]}));
 }
});
test('NX251 validates every near frame component and positive finite radius before grouping',()=>{
 for(const field of ['ox','oz','th','y0'])for(const value of [NaN,Infinity,-Infinity,undefined,'0']){
  const b=bucket({bk:'near'});b.frame[field]=value;rejects(b,'frame.'+field);
 }
 for(const frame of [undefined,null,{}])rejects(bucket({bk:'near',frame}),'frame');
 for(const nearR of [0,-1,NaN,Infinity,-Infinity,undefined,'200'])rejects(bucket({bk:'near',nearR}),'nearR');
 rejects(bucket({bk:'unknown'}),'bk');
});
test('NX251 preflights all selected buckets before allocating outputs or mutating a valid prefix',()=>{
 for(const bad of [bucket({i:[0,1,500]}),bucket({bk:'near',nearR:0}),bucket({n:undefined})]){
  const prefix=bucket(),gfx=descriptor(),buffers=[prefix,bad],before=structuredClone({buffers,gfx}),probe=allocationProbe();
  assert.throws(()=>probe.convert(buffers,gfx),error=>error.name==='Error'&&error.message.includes(key));
  assert.equal(probe.count(),0,'no output arrays allocated before the last selected bucket is validated');
  assert.deepEqual({buffers,gfx},before);
 }
});
test('NX251 disabled and unselected/empty packets retain identity and bypass validation',()=>{
 const buffers=new Proxy([],{get(){throw Error('disabled buffers were inspected');}}),probe=allocationProbe();
 const disabled=probe.convert(buffers,null);
 assert.equal(disabled.buffers,buffers);assert.deepEqual(structuredClone({...disabled,buffers:null}),
  {buffers:null,gfx:[],converted:{verts:0,tris:0},addedBytes:0});
 assert.equal(probe.count(),0);
 const unselected={key:'kit:flat'},empty={key,i:[],bk:'near'},typedEmpty={key,i:new Uint16Array()};
 const r=convertLandmarkBuffers([unselected,empty,typedEmpty],descriptor({tile:0}));
 assert.deepEqual(r.buffers,[unselected,empty,typedEmpty]);
 for(const [i,b] of [unselected,empty,typedEmpty].entries())assert.equal(r.buffers[i],b);
 assert.deepEqual(r.gfx,[]);assert.deepEqual(r.converted,{verts:0,tris:0});assert.equal(r.addedBytes,0);
});
test('NX251 preserves ordered triangles, group order, near visibility domains and packed ABI',()=>{
 const a=bucket({i:[2,0,1,1,2,0]}),b=bucket({key:'kit:other'}),near=bucket({bk:'near'});
 const nearTurned=bucket({bk:'near',frame:{...near.frame,th:1.7,y0:99}});
 const far=bucket({bk:'near',nearR:201}),later=bucket({key:'kit:later'});
 const gfx=descriptor();gfx.rows[b.key]={...gfx.rows[key],pool:'other',layer:0};
 gfx.rows[later.key]={...gfx.rows[key],layer:255,tile:2,typLin:[1,1,1]};
 const buffers=freeze([a,b,near,nearTurned,far,later]),before=structuredClone({buffers,gfx});freeze(gfx);
 const r=convertLandmarkBuffers(buffers,gfx);
 assert.deepEqual(r.gfx.map(g=>[g.pool,g.bk,g.nearR]),[
  ['albedo:512x512','core',200],['other','core',200],['albedo:512x512','near',200],['albedo:512x512','near',201]]);
 const [core,,joined]=r.gfx;
 assert.deepEqual([...core.i],[2,0,1,1,2,0,3,4,5]);assert.deepEqual([...joined.i],[0,1,2,3,4,5]);
 assert.deepEqual([...core.p],[...a.p,...later.p]);assert.deepEqual([...joined.p],[...near.p,...nearTurned.p]);
 assert.deepEqual([...core.n],[...a.n,...later.n]);
 assert.deepEqual([...core.u],[...a.u.map(x=>x*4),...later.u.map(x=>x*2)]);
 assert.deepEqual([...core.t],[...a.c.map((x,i)=>Math.fround(x/gfx.rows[key].typLin[i%3])),...later.c.map(Math.fround)]);
 assert.deepEqual([...core.l],[7,7,7,255,255,255]);assert.deepEqual([...core.a],Array.from({length:6},()=>[0,2,0,0]).flat());
 assert.equal(core.frame,a.frame);assert.equal(joined.frame,near.frame);
 assert.ok(core.p instanceof Float32Array&&core.n instanceof Float32Array&&core.u instanceof Float32Array&&core.t instanceof Float32Array);
 assert.ok(core.l instanceof Uint8Array&&core.a instanceof Uint8Array&&core.i instanceof Uint16Array);
 assert.deepEqual(Object.keys(core),['pool','kind','bk','frame','nearR','p','n','u','t','l','a','i','sphere']);
 assert.deepEqual(r.converted,{verts:18,tris:7});assert.equal(r.addedBytes,18*8);
 assert.deepEqual(core.sphere,[1,1,0,Math.sqrt(2)]);assert.deepEqual({buffers,gfx},before);
});
test('NX251 keeps zero-area triangles and unusual finite normals/colours without repair',()=>{
 const b=freeze(bucket({p:Array(9).fill(2),n:[-3,7,0,4,0,0,0,0,-5],c:[-1,2,0,4,-2,9,0,7,-3],i:[0,0,0]}));
 const gfx=freeze(descriptor()),before=structuredClone({b,gfx}),g=convertLandmarkBuffers([b],gfx).gfx[0];
 assert.deepEqual([...g.p],b.p);assert.deepEqual([...g.n],b.n);assert.deepEqual([...g.i],b.i);
 assert.deepEqual([...g.t],b.c.map((x,i)=>Math.fround(x/gfx.rows[key].typLin[i%3])));
 assert.deepEqual(g.sphere,[2,2,2,0]);assert.deepEqual({b,gfx},before);
 const huge=bucket({p:[-3e38,0,0,3e38,0,0,0,3e38,0]});
 assert.ok(convertLandmarkBuffers([huge],descriptor()).gfx[0].sphere.every(Number.isFinite));
});
function largeBucket(verts){
 return bucket({p:new Float32Array(verts*3),n:new Float32Array(verts*3),c:new Float32Array(verts*3).fill(1),
  u:new Float32Array(verts*2),i:[0,1,verts-1]});
}
test('NX251 retains the 65535/65536 vertex index-width boundary without wrapping',()=>{
 for(const verts of [65535,65536]){
  const b=largeBucket(verts),before=structuredClone(b),r=convertLandmarkBuffers([b],descriptor()),g=r.gfx[0];
  assert.equal(g.i.constructor,verts>65535?Uint32Array:Uint16Array);assert.deepEqual([...g.i],b.i);
  assert.deepEqual(r.converted,{verts,tris:1});assert.equal(r.addedBytes,verts*8);assert.deepEqual(b,before);
 }
 const r=convertLandmarkBuffers([largeBucket(32768),largeBucket(32768)],descriptor());
 assert.ok(r.gfx[0].i instanceof Uint32Array);assert.deepEqual([...r.gfx[0].i],[0,1,32767,32768,32769,65535]);
 assert.equal(r.addedBytes,65536*8+12);
});
