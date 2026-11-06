import test from 'node:test';
import assert from 'node:assert/strict';
import { CompressedTexture } from 'three';
import { createPool } from '../js/gfx/materials/pool.js';
import { textureBytes } from '../js/gfx/stats.js';
import { predictFormat,chainBytes } from '../js/gfx/tex_formats.js';
const renderer={initTexture(){},copyTextureToTexture(...args){this.copies.push(args);},copies:[]};
test('XB3 pool leases preserve live slots and reuse released slots in LRU order',()=>{
 const p=createPool({key:'albedo:4x4',capacity:2,profile:'T3',fallback:true,renderer});
 const a=p.acquire('a'),b=p.acquire('b');assert.equal(p.acquire('a'),a);assert.throws(()=>p.acquire('c'),/albedo:4x4/);
 p.release('a');assert.throws(()=>p.acquire('c'));p.release('a');assert.equal(p.acquire('c'),a);assert.equal(p.slot('b'),b);
 assert.equal(p.bytes().allocated,textureBytes(p.texture)+textureBytes(p.table));p.dispose();
});
test('XB3 compressed arrays allocate capacity and upload each mip without CPU capacity copy',()=>{
 const target=predictFormat('albedo',{bptc:true}),w=8,h=8,levels=4,capacity=4;
 for(const cpuBacked of [false,true]){
  renderer.copies=[];const p=createPool({key:'albedo:8x8',capacity,profile:'T3',renderer,w,h,levels,target,cpuBacked});
  const mips=Array.from({length:levels},(_,i)=>{const width=Math.max(1,w>>i),height=Math.max(1,h>>i);return {width,height,data:new Uint8Array(chainBytes(width,height,1,target))};});
  const s=new CompressedTexture(mips,w,h,target.format);const layer=p.acquire('a');p.enqueue(layer,s);assert.equal(p.tick(1),1);
  const bytes=chainBytes(w,h,levels,target,capacity),actual=p.bytes();assert.equal(actual.textureBytes,bytes);
  if(cpuBacked){assert.equal(textureBytes(p.texture),bytes);assert.equal(actual.cpuBytes,bytes);}else{
   assert.equal(actual.cpuBytes,0);assert.equal(textureBytes(p.texture),chainBytes(w,h,1,target,capacity));assert.equal(actual.hudGap,bytes-textureBytes(p.texture));
   assert.equal(renderer.copies.length,levels);renderer.copies.forEach((a,i)=>{assert.equal(a[4],0);assert.equal(a[5],i);assert.equal(a[3].z,layer);});
  }
  const wrong=new CompressedTexture(mips,16,h,target.format);assert.throws(()=>p.enqueue(layer,wrong),/mismatch/i);p.dispose();
 }
});
test('XB3 measured strip bounds do not receive a second inset',async()=>{
 const {stripUV}=await import('../js/gfx/materials/trim.js');
 const row={srcH:2048,loadedH:512,strips:[{rawPx:{v0:400,v1:800},px:{v0:406,v1:794},v0:406/2048,v1:794/2048,inset:6}]};
 assert.equal(stripUV(row,0,0),406/2048);assert.equal(stripUV(row,0,1),794/2048);
});
