import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStats, textureBytes, geometryBytes, targetBytes } from '../js/gfx/stats.js';
export function fixture(autoReset=true){
  let t=0;const listeners=new Map();const hooks={on(k,f){listeners.set(k,f);return()=>listeners.delete(k);},emit(k){listeners.get(k)?.();}};
  const scene={children:[]};const info={autoReset,render:{calls:0,triangles:0,frame:0},programs:[],memory:{textures:0,geometries:0}};
  const renderer={info,shadowMap:{render(){info.render.calls+=2;info.render.triangles+=20;}},getContext:()=>({getExtension:()=>null}),getPixelRatio:()=>1,getDrawingBufferSize(v){return v.set(100,100);},render(s){info.render.frame++;if(s===scene)this.shadowMap.render();if(info.autoReset){info.render.calls=0;info.render.triangles=0;}info.render.calls+=s===scene?5:1;info.render.triangles+=s===scene?50:1;}};
  const stats=createStats({renderer,scene,hooks,now:()=>t});
  return {stats,renderer,scene,hooks,listeners,advance:n=>t+=n};
}
test('X0b inert/started/restored counters include shadow and all composer passes',()=>{
  for(const reset of [true,false]){
    const f=fixture(reset),r=f.renderer,render=r.render,shadow=r.shadowMap.render;
    f.stats.frameBegin(0);assert.equal(r.render,render);assert.equal(r.shadowMap.render,shadow);assert.equal(f.listeners.size,0);
    f.stats.start();f.stats.frameBegin(0);f.advance(2);f.hooks.emit('frame');r.render(f.scene);for(let i=0;i<3;i++)r.render({});f.advance(3);f.hooks.emit('rendered');
    const s=f.stats.sample();assert.deepEqual(s.calls,{main:5,shadow:2,post:3,other:0,total:10});assert.equal(s.tris.total,73);assert.equal(s.cpuFrameMs,5);assert.equal(s.cpuRenderMs,3);assert.equal(s.gpuMs,null);assert.equal(s.gpuTimer,'none');assert.equal(r.info.autoReset,reset);
    f.stats.stop();assert.equal(r.render,render);assert.equal(r.shadowMap.render,shadow);assert.equal(f.listeners.size,0);
  }
});
test('X0b missing rendered frames are dropped, ring storage never grows',()=>{
  const f=fixture();f.stats.start({capacity:32});const allocations=f.stats.diagnostics().bufferAllocations;
  f.stats.frameBegin(0);f.stats.frameBegin(17);f.hooks.emit('frame');f.renderer.render(f.scene);f.hooks.emit('rendered');
  assert.equal(f.stats.window(2000).droppedFrames,1);
  for(let i=2;i<500;i++){f.advance(17);f.stats.frameBegin(i*17);f.hooks.emit('frame');f.renderer.render(f.scene);f.hooks.emit('rendered');}
  assert.equal(f.stats.diagnostics().bufferAllocations,allocations);assert.equal(f.stats.window(1e9).n,32);f.stats.stop();
});
test('X0b texture format table, mip chains, cube, depth and unique interleaved buffers',()=>{
  const tex=(format,type=THREE.UnsignedByteType)=>({isTexture:true,format,type,image:{width:16,height:16},generateMipmaps:false});
  assert.equal(textureBytes({...tex(THREE.RGBAFormat),generateMipmaps:true}),16*16*4*4/3);
  for(const [format,bpp] of [[THREE.RGB_ETC2_Format,4],[THREE.RGBA_ASTC_4x4_Format,8],[THREE.RGBA_BPTC_Format,8]])assert.equal(textureBytes({...tex(format),isCompressedTexture:true}),16*16*bpp/8);
  assert.equal(textureBytes({...tex(THREE.RGB_ETC2_Format),isCompressedTexture:true,mipmaps:[{data:new Uint8Array(31)},{data:new Uint8Array(7)}]}),38);
  assert.equal(textureBytes({...tex(THREE.RGBAFormat),isCubeTexture:true,image:Array.from({length:6},()=>({width:16,height:16}))}),6144);
  assert.equal(textureBytes({...tex(THREE.RGBAFormat),isDataArrayTexture:true,image:{width:16,height:16,depth:5}}),5120);
  const buffer=new THREE.InterleavedBuffer(new Float32Array(60),6),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.InterleavedBufferAttribute(buffer,3,0));g.setAttribute('normal',new THREE.InterleavedBufferAttribute(buffer,3,3));assert.equal(geometryBytes(g),240);
  const rt=new THREE.WebGLRenderTarget(16,16,{samples:4,depthBuffer:false});assert.equal(targetBytes(rt),1024*5);rt.dispose();
});
test('X0b delayed GPU query attaches to its original frame and disjoint invalidates pending results',()=>{
  const f=fixture();let disjoint=false,available=false,active=null,deleted=0,created=0;
  const ext={TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2};const gl={CURRENT_QUERY:3,QUERY_RESULT_AVAILABLE:4,QUERY_RESULT:5,getExtension:()=>ext,getParameter:()=>disjoint,createQuery:()=>({n:created++}),beginQuery:(target,q)=>active=q,endQuery:()=>active=null,getQuery:()=>active,getQueryParameter:(q,k)=>k===4?available:4000000,deleteQuery:()=>deleted++};
  f.renderer.getContext=()=>gl;f.stats.start();f.stats.frameBegin(0);f.hooks.emit('frame');f.renderer.render(f.scene);f.hooks.emit('rendered');assert.equal(f.stats.sample().gpuMs,null);available=true;assert.equal(f.stats.window(2000).gpuP95,4);assert.equal(f.stats.sample(0).gpuMs,4);
  available=false;f.stats.frameBegin(17);f.hooks.emit('frame');f.renderer.render(f.scene);f.hooks.emit('rendered');disjoint=true;available=true;f.stats.window(2000);assert.equal(f.stats.sample(1).gpuMs,null);assert.equal(created,4);f.stats.stop();assert.equal(deleted,4);
});
test('X0b bytes slices deduplicate shared textures and RT attachments, throttle rescans',()=>{
  let clock=0;const texture={isTexture:true,format:1023,type:1009,image:{width:16,height:16},userData:{gfx2:true}};
  const rt={isWebGLRenderTarget:true,width:16,height:16,texture,depthBuffer:false,samples:4};
  const scene={isObject3D:true,children:[{isObject3D:true,children:[],material:{map:texture,uniforms:{rt:{value:rt}}}}]};
  const s=createStats({scene,renderer:{},hooks:{},now:()=>clock});let b;for(let i=0;i<100;i++){b=s.bytes();if(!b.pending)break;}
  assert.equal(b.texMiB,0);assert.equal(b.rtMiB,5120/1048576);assert.equal(s.bytes(),b);clock=5000;assert.ok(s.bytes().pending||s.bytes().measuredAt===5000);
});
test('X0b split patches only sampled frames and restores immediately',()=>{
  const f=fixture();f.scene.traverse=fn=>fn(f.scene);f.stats.start();f.stats.split(true);f.stats.frameBegin(0);f.hooks.emit('frame');f.renderer.render(f.scene);f.hooks.emit('rendered');assert.ok(f.stats.sample().subsystems);
  f.advance(100);f.stats.frameBegin(100);f.hooks.emit('frame');f.renderer.render(f.scene);f.hooks.emit('rendered');assert.equal(f.stats.sample().subsystems,undefined);f.stats.stop();
});
test('X0b separate typed views are separate uploads while interleaved buffers are one',()=>{
  const storage=new Float32Array(18),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(storage.subarray(0,9),3));g.setAttribute('normal',new THREE.BufferAttribute(storage.subarray(9),3));assert.equal(geometryBytes(g),72);
  const seen=new Set();assert.equal(geometryBytes(g,seen),72);assert.equal(geometryBytes(g,seen),0);
});
test('X0b RAF observer counts capped callbacks and is removed on stop',()=>{
  const oldRaf=globalThis.requestAnimationFrame,oldCancel=globalThis.cancelAnimationFrame;
  const callbacks=new Map();let id=0,cancelled=0;globalThis.requestAnimationFrame=f=>(callbacks.set(++id,f),id);globalThis.cancelAnimationFrame=k=>{callbacks.delete(k);cancelled++;};
  try{const f=fixture();f.stats.start({cap:30});f.stats.frameBegin(0);f.hooks.emit('frame');f.renderer.render(f.scene);f.hooks.emit('rendered');callbacks.get(1)(0);callbacks.get(2)(16.667);f.stats.frameBegin(33.334);f.hooks.emit('frame');f.renderer.render(f.scene);f.hooks.emit('rendered');callbacks.get(3)(33.334);const s=f.stats.sample();assert.equal(s.skippedByCap,1);assert.equal(s.droppedFrames,1);assert.ok(Math.abs(s.refreshHz-60)<.01);assert.equal(s.cap,30);f.stats.stop();assert.equal(cancelled,1);}finally{if(oldRaf)globalThis.requestAnimationFrame=oldRaf;else delete globalThis.requestAnimationFrame;if(oldCancel)globalThis.cancelAnimationFrame=oldCancel;else delete globalThis.cancelAnimationFrame;}
});
