import test from 'node:test';import assert from 'node:assert/strict';
import {BufferAttribute,DataTexture,CompressedTexture,RGBAFormat,UnsignedByteType,BoxGeometry,InstancedMesh,MeshStandardMaterial} from 'three';
import {createPool,prepare} from '../js/gfx/materials/pool.js';
import {textureBytes} from '../js/gfx/stats.js';
import {chainBytes,predictFormat} from '../js/gfx/tex_formats.js';
test('XB3 pool: refcounts, LRU, overflow, allocated bytes and bounded queue',()=>{
 const p=createPool({key:'albedo:4x4',mapKind:'albedo',w:4,h:4,levels:1,capacity:2,profile:'T1',fallback:true,flatSlots:0});
 const a=p.acquire('a'),b=p.acquire('b');assert.equal(p.acquire('a'),a);assert.throws(()=>p.acquire('c'),/albedo:4x4/);
 p.release('a');assert.throws(()=>p.acquire('c'));p.release('a');p.release('b');assert.equal(p.acquire('c'),a);
 assert.equal(p.bytes().allocated,textureBytes(p.texture)+textureBytes(p.table));
 const src=new DataTexture(new Uint8Array(4*4*4),4,4);p.enqueue(a,src);assert.equal(p.tick(1),1);assert.equal(p.tick(1),0);p.dispose();
});
test('XB3 pool: no capacity CPU copy, per-mip CPU upload, X0b gap is explicit',()=>{
 const target=predictFormat('albedo',{bptc:true}),calls=[],renderer={initTexture(){},copyTextureToTexture(...a){calls.push(a);}};
 const p=createPool({key:'albedo:8x8',mapKind:'albedo',w:8,h:8,levels:4,capacity:4,profile:'T3',target,renderer,flatSlots:0});
 assert.equal(p.texture.source.dataReady,false);assert.ok(p.texture.mipmaps.every(m=>!m.data));assert.equal(p.bytes().cpuBytes,0);
 const src=new CompressedTexture(Array.from({length:4},(_,i)=>({width:Math.max(1,8>>i),height:Math.max(1,8>>i),data:new Uint8Array(i===0?64:16)})),8,8,target.format,UnsignedByteType);
 const slot=p.acquire('a');p.enqueue(slot,src);p.tick(1);assert.equal(calls.length,4);calls.forEach((a,i)=>{assert.equal(a[0],src);assert.equal(a[4],0);assert.equal(a[5],i);assert.equal(a[3].z,slot);});
 assert.equal(p.bytes().texture,chainBytes(8,8,4,target,4));assert.equal(textureBytes(p.texture),64*4);assert.equal(p.bytes().hudGap,p.bytes().texture-textureBytes(p.texture));p.dispose();
 const cpu=createPool({key:'nrao:8x8',mapKind:'nrao',w:8,h:8,levels:4,capacity:4,profile:'T3',target,cpuBacked:true,flatSlots:0});assert.equal(cpu.bytes().texture,textureBytes(cpu.texture));assert.equal(cpu.bytes().cpuBytes,cpu.bytes().texture);cpu.dispose();
});
test('XB3 prepare: explicit layer, tint, auxiliary and normalized white color on both feeds',()=>{
 for(const target of [new BoxGeometry(),new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial(),3)]){
  prepare(target,{layer:2});const g=target.geometry??target,n=target.isInstancedMesh?3:g.attributes.position.count;
  for(const [name,size,defaults]of [['gfxLayer',1,[2]],['gfxTint',3,[0,0,0]],['gfxAux',4,[0,0,0,1]],['color',3,[255,255,255]]]){const a=g.getAttribute(name);assert.equal(a.count,n);assert.equal(a.itemSize,size);assert.deepEqual(Array.from(a.array.slice(0,size)),defaults);if(target.isInstancedMesh)assert.ok(a.isInstancedBufferAttribute);}
  assert.equal(g.getAttribute('color').normalized,true);assert.ok(g.getAttribute('color').array instanceof Uint8Array);
 }
 const rgba=new BoxGeometry();rgba.setAttribute('color',new BufferAttribute(new Uint8Array(rgba.getAttribute('position').count*4),4,true));assert.throws(()=>prepare(rgba),/attribute size color/);rgba.dispose();
 const truncated=new BoxGeometry();truncated.setAttribute('gfxAux',new BufferAttribute(new Float32Array(truncated.getAttribute('position').count*3),3));assert.throws(()=>prepare(truncated),/attribute size gfxAux/);truncated.dispose();
});
