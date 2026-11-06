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
test('XB3 releases uploaded source CPU bytes but keeps the fallback destination for future layer updates',()=>{
 const target=predictFormat('albedo',{bptc:true}),w=8,h=8,levels=4;
 for(const cpuBacked of [false,true])for(const releaseCpuAfterUpload of [false,true]){
  const renderer={initTexture(){},copyTextureToTexture(){}},p=createPool({key:'albedo:8x8',capacity:2,profile:'T3',renderer,w,h,levels,target,cpuBacked,releaseCpuAfterUpload});
  for(let layer=0;layer<2;layer++){
   const mips=Array.from({length:levels},(_,i)=>({width:w>>i,height:h>>i,data:new Uint8Array(chainBytes(w>>i,h>>i,1,target)).fill(layer+1)})),src=new CompressedTexture(mips,w,h,target.format);
   let disposed=false;src.addEventListener('dispose',()=>{disposed=true;});p.enqueue(p.acquire('row'+layer),src);
   const pending=p.bytes();assert.equal(pending.cpuPendingBytes,chainBytes(w,h,levels,target));assert.equal(pending.cpuRetainedBytes,pending.cpuBytes+pending.cpuTableBytes+pending.cpuPendingBytes);
   p.tick();assert.equal(disposed,true);assert.equal(src.mipmaps.length,releaseCpuAfterUpload?0:levels);assert.equal(p.bytes().cpuPendingBytes,0);
   if(cpuBacked)assert.equal(p.texture.mipmaps[0].data[layer*chainBytes(w,h,1,target)],layer+1);
  }
  const stats=p.bytes();assert.equal(stats.cpuBytes,cpuBacked?chainBytes(w,h,levels,target,2):0);assert.equal(stats.cpuRetainedBytes,stats.cpuBytes+stats.cpuTableBytes);assert.equal(stats.allocated,stats.textureBytes+stats.tableBytes);p.dispose();
 }
 let fail=true;const retryRenderer={initTexture(){},copyTextureToTexture(){if(fail)throw Error('upload failed');}},p=createPool({key:'albedo:4x4',capacity:1,profile:'T3',renderer:retryRenderer,target,releaseCpuAfterUpload:true});
 const src=new CompressedTexture([{width:4,height:4,data:new Uint8Array(16)}],4,4,target.format);p.enqueue(p.acquire('retry'),src);
 assert.throws(()=>p.tick(),/upload failed/);assert.equal(src.mipmaps.length,1);assert.equal(p.bytes().cpuPendingBytes,16);
 fail=false;assert.equal(p.tick(),1);assert.equal(src.mipmaps.length,0);assert.equal(p.bytes().cpuPendingBytes,0);p.dispose();
});
test('XB3 CPU release/no-copy options cannot bypass either vendor upload guard',()=>{
 const target=predictFormat('albedo',{bptc:true}),brokenArray={isWebGLRenderer:true,initTexture(){},copyTextureToTexture(){throw Error('must use layer updates');}},brokenColour={...brokenArray,copyTextureToTexture(){const isDst3D=dstTexture.isCompressedArrayTexture;}};
 for(const renderer of [brokenArray,brokenColour]){
  const p=createPool({key:'albedo:4x4',capacity:1,profile:'T3',renderer,target,cpuBacked:false,releaseCpuAfterUpload:true});
  assert.equal(p.bytes().uploadPath,'cpu_layer_updates');assert.equal(p.bytes().uploadFallback,'r186_array_copy_or_srgb_target');
  const src=new CompressedTexture([{width:4,height:4,data:new Uint8Array(16).fill(37)}],4,4,target.format);p.enqueue(p.acquire('row'),src);p.tick();
  assert.equal(p.bytes().cpuBytes,16);assert.equal(p.texture.mipmaps[0].data[0],37);assert.equal(src.mipmaps.length,0);p.dispose();
 }
});
