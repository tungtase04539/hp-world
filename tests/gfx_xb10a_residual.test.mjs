import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto,createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {parityBoundsOverlap,installParityDrawAuditInPage,auditParityDrawsInPage,runProbe} from '../tools/qa/gfx/xb10_probe.mjs';
import {reset} from './fixtures/gfx_xb10a/mock_probe.mjs';

test('XB10a bbox diagnostic uses homogeneous projection and keeps uncertain bounds conservatively',()=>{
  const bbox={x:287,y:79,width:33,height:37};
  const clip=(x,y,w=1)=>[(x/160-1)*w,(1-y/90)*w,0,w];
  assert.equal(parityBoundsOverlap([clip(288,80,2),clip(319,115,2)],bbox,320,180),true);
  assert.equal(parityBoundsOverlap([clip(270,80),clip(286,115)],bbox,320,180),false);
  assert.equal(parityBoundsOverlap([clip(287,117),clip(319,130)],bbox,320,180),false);
  assert.equal(parityBoundsOverlap([clip(320,79),clip(330,90)],bbox,320,180),false);
  assert.equal(parityBoundsOverlap([[0,0,0,-1]],bbox,320,180),true);
  assert.equal(parityBoundsOverlap([[NaN,0,0,1]],bbox,320,180),true);
  assert.equal(parityBoundsOverlap([],bbox,320,180),true);
});

function auditHarness(){
  const calls=[],bindings={read:{saved:'read'},pack:{saved:'pack'}},initial={...bindings};
  const texture={isTexture:true,name:'fixture',image:{width:2,height:2},generateMipmaps:false,mipmaps:[],version:1};
  const gl={READ_FRAMEBUFFER_BINDING:1,PIXEL_PACK_BUFFER_BINDING:2,READ_FRAMEBUFFER:3,PIXEL_PACK_BUFFER:4,COLOR_ATTACHMENT0:5,TEXTURE_2D:6,FRAMEBUFFER_COMPLETE:7,IMPLEMENTATION_COLOR_READ_TYPE:8,IMPLEMENTATION_COLOR_READ_FORMAT:9,FLOAT:10,HALF_FLOAT:11,UNSIGNED_BYTE:12,RGBA:13,NO_ERROR:0,CURRENT_PROGRAM:14,ACTIVE_UNIFORMS:15,VIEWPORT:16,SCISSOR_BOX:17,
    getParameter(key){return key===1?bindings.read:key===2?bindings.pack:key===8?this.FLOAT:key===9?this.RGBA:key===16||key===17?[0,0,320,180]:null;},
    bindBuffer(_target,value){bindings.pack=value;},bindFramebuffer(_target,value){bindings.read=value;},
    createFramebuffer:()=>({temporary:true}),deleteFramebuffer(value){calls.push(['delete',value]);},framebufferTexture2D(){},checkFramebufferStatus(){return this.FRAMEBUFFER_COMPLETE;},
    readPixels(x,y,w,h,_format,type,data){calls.push(['read',x,y,w,h,type]);for(let i=0;i<data.length;i++)data[i]=i/16;},getError:()=>0,
    isEnabled:()=>true,getProgramParameter:()=>0};
  const geometry={attributes:{position:{itemSize:3,count:1,array:new Float32Array([1,2,3])}}},material={name:'fixture',type:'MeshBasicMaterial',map:texture},object={name:'building',type:'Mesh',matrixWorld:{toArray:()=>[1]},children:[]};
  const renderer={domElement:{width:320,height:180},properties:{get:()=>({__webglTexture:{}})},getContext:()=>gl,getRenderTarget:()=>null,renderBufferDirect(){calls.push(['draw']);return 42;}};
  class Raycaster{setFromCamera(){}intersectObject(){return [];}}
  class Vector2{constructor(x,y){Object.assign(this,{x,y});}}
  const listeners=new Map(),hp={renderer,world:{},camera:{},scene:{},hooks:{on(event,fn){listeners.set(event,fn);return ()=>listeners.delete(event);}},THREE:{Raycaster,Vector2}};
  const context=vm.createContext({__hp:hp,crypto:webcrypto});context.window=context;
  context.__xb10DrawAudit={bbox:{x:287,y:79,width:33,height:37},enabled:true,draws:[{object,geometry,material,world:true,instances:[0],uniforms:{fixture:[1]},state:{depthWrite:true}}]};
  return {context,hp,gl,texture,calls,bindings,initial,listeners};
}
const runAudit=f=>vm.runInContext('('+auditParityDrawsInPage.toString()+')()',f.context);
test('XB10a held-frame audit hashes real GPU bytes and preserves half-float intermediates and GL bindings',async()=>{
  const f=auditHarness();f.hp.post={scenePass:{sceneRT:{width:320,height:180,texture:{...f.texture,image:{width:320,height:180}}},aoEnabled:true,aoMat:{uniforms:{uRadius:{value:7}}}}};
  const result=await runAudit(f);
  assert.equal(result.schema,'hp-xb10-draw-audit/1');assert.equal(result.draws[0].reference,'building[0]');
  assert.equal(result.textures.length,1);assert.equal(result.textures[0].levels[0].type,f.gl.FLOAT);
  const data=new Float32Array(16);for(let i=0;i<data.length;i++)data[i]=i/16;
  assert.equal(result.textures[0].levels[0].sha256,createHash('sha256').update(data).digest('hex'));
  const target=result.post.targets[0];assert.equal(target.name,'scene');assert.equal(target.x,287);assert.equal(target.y,64);assert.equal(target.width,33);assert.equal(target.height,37);
  assert.equal(target.values[1],1/16);assert.equal(result.post.ao.uRadius,7);
  assert.equal(f.calls.filter(c=>c[0]==='read').length,2);assert.deepEqual(f.bindings,f.initial);
  assert.equal(f.calls.filter(c=>c[0]==='draw').length,0,'auditing must not render another image');
});
test('XB10a unreadable GPU levels retain their error and restore GL state; disabled audit reads nothing',async()=>{
  const f=auditHarness();f.gl.checkFramebufferStatus=()=>-1;
  const result=await runAudit(f);assert.match(result.textures[0].levels[0].error,/not color-readable/);
  assert.equal('sha256' in result.textures[0].levels[0],false);assert.deepEqual(f.bindings,f.initial);
  f.context.__xb10DrawAudit.enabled=false;assert.equal(await runAudit(f),null);assert.equal(f.calls.filter(c=>c[0]==='read').length,0);
});
test('XB10a half-float readback retains exact binary16 words instead of rounding them to bytes',async()=>{
  const f=auditHarness(),get=f.gl.getParameter.bind(f.gl),words=[0x3800,0x3c00,0x4000,0x3c00];
  f.gl.getParameter=key=>key===f.gl.IMPLEMENTATION_COLOR_READ_TYPE?f.gl.HALF_FLOAT:get(key);
  f.gl.readPixels=(_x,_y,_w,_h,_format,type,data)=>{
    assert.equal(type,f.gl.HALF_FLOAT);assert.equal(data.constructor.name,'Uint16Array');
    for(let i=0;i<data.length;i++)data[i]=words[i%4];
  };
  f.hp.post={scenePass:{sceneRT:{width:320,height:180,texture:{...f.texture,image:{width:320,height:180}}}}};
  const result=await runAudit(f),target=result.post.targets[0];
  assert.equal(target.type,f.gl.HALF_FLOAT);assert.deepEqual(Array.from(target.values.slice(0,4)),words);
  assert.equal(target.sha256,createHash('sha256').update(Uint16Array.from(target.values)).digest('hex'));
  assert.deepEqual(f.bindings,f.initial);
});
test('XB10a GPU-only geometry attributes remain unknown without aborting the held-frame diagnostic',async()=>{
  const f=auditHarness(),g=f.context.__xb10DrawAudit.draws[0].geometry;
  g.attributes.gpu={isGLBufferAttribute:true,itemSize:3,count:4};
  g.attributes.interleaved={isInterleavedBufferAttribute:true,itemSize:2,count:1,data:{array:new Float32Array([2,3])}};
  g.index={isGLBufferAttribute:true,itemSize:1,count:3};
  const result=await runAudit(f),attrs=result.geometries[0].attributes;
  assert.equal(attrs.gpu.sha256,null);assert.match(attrs.gpu.error,/CPU attribute bytes unavailable/);
  assert.equal(attrs.interleaved.sha256,createHash('sha256').update(g.attributes.interleaved.data.array).digest('hex'));
  assert.equal(result.geometries[0].index.sha256,null);assert.match(result.geometries[0].index.error,/unavailable/);
  assert.equal(result.textures[0].levels[0].sha256.length,64);assert.deepEqual(f.bindings,f.initial);
});
test('XB10a released texture images retain missing dimensions; implicit lighting textures are audited too',async()=>{
  const f=auditHarness();f.texture.image=null;f.hp.scene.environment={...f.texture,name:'environment',image:{width:2,height:2}};
  const result=await runAudit(f);assert.match(result.textures[0].error,/dimensions unavailable/);assert.equal(result.textures[0].levels.length,0);
  assert.equal(result.lighting[0].reference,'scene.environment');assert.equal(result.textures[result.lighting[0].texture].levels[0].sha256.length,64);
  assert.deepEqual(f.bindings,f.initial);
});
test('XB10a draw observer forwards every original call and resets history at each game frame',()=>{
  const f=auditHarness(),original=f.hp.renderer.renderBufferDirect;
  vm.runInContext('('+installParityDrawAuditInPage.toString()+')('+JSON.stringify({overlapSource:parityBoundsOverlap.toString()})+')',f.context);
  const draw=()=>f.hp.renderer.renderBufferDirect({},null,{}, {},{},null);
  assert.equal(draw(),42);assert.equal(f.context.__xb10DrawAudit.draws.length,0);
  f.context.__xb10DrawAudit.enabled=true;assert.equal(draw(),42);assert.equal(f.context.__xb10DrawAudit.draws.length,1);
  f.listeners.get('frame')();assert.equal(f.context.__xb10DrawAudit.draws.length,0);
  assert.equal(f.calls.filter(c=>c[0]==='draw').length,2);
  f.context.__xb10DrawAudit.release();assert.equal(f.hp.renderer.renderBufferDirect,original);assert.equal(f.listeners.size,0);assert.equal(f.context.__xb10DrawAudit,undefined);
});
test('XB10a observer failures cannot interrupt an already submitted draw',()=>{
  const f=auditHarness();
  vm.runInContext('('+installParityDrawAuditInPage.toString()+')('+JSON.stringify({overlapSource:parityBoundsOverlap.toString()})+')',f.context);
  f.context.__xb10DrawAudit.enabled=true;
  f.gl.getParameter=()=>{throw Error('observer unavailable');};
  assert.equal(f.hp.renderer.renderBufferDirect({},null,{}, {},{},null),42);
  assert.match(f.context.__xb10DrawAudit.errors[0],/observer unavailable/);
  assert.equal(f.calls.filter(c=>c[0]==='draw').length,1);
});
test('XB10a unavailable CPU raycasts retain candidate errors without losing the GPU diagnostic',async()=>{
  const f=auditHarness();f.hp.THREE.Raycaster=class{setFromCamera(){}intersectObject(){throw Error('GPU position unavailable');}};
  const result=await runAudit(f);assert.equal(result.hits.length,3);assert.match(result.hits[0].errors[0].error,/GPU position unavailable/);
  assert.equal(result.textures[0].levels[0].sha256.length,64);assert.deepEqual(f.bindings,f.initial);
});
test('XB10a audit exceptions remain evidence and cannot mask exact or failing image/control comparisons',async t=>{
  t.mock.method(console,'log',()=>{});
  const saved=process.env.PW_PATH,dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb10-audit-failure-'));
  const fixture=new URL('./fixtures/gfx_xb10a/mock_probe.mjs',import.meta.url).href;
  const source=`import {chromium as original} from ${JSON.stringify(fixture)};
    export const chromium={async launch(...args){const browser=await original.launch(...args),newContext=browser.newContext;
      browser.newContext=async(...args)=>{const context=await newContext(...args),newPage=context.newPage;
        context.newPage=async()=>{const page=await newPage(),evaluate=page.evaluate;page.evaluate=async(fn,arg)=>{if(fn.name==='auditParityDrawsInPage')throw Error('diagnostic unavailable');return evaluate(fn,arg);};return page;};return context;};return browser;}};`;
  process.env.PW_PATH='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
  try{
    for(const scenario of ['exact','nondeterministic']){
      reset(scenario);const out=path.join(dir,scenario),result=await runProbe({mode:'parity',base:'.',final:'.',out});
      assert.equal(result.fatal,null);assert.equal(result.parity.pass,scenario==='exact');assert.equal(result.parity.selfControl.pass,scenario==='exact');assert.equal(result.parity.comparisons.length,48);
      for(const row of result.parity.comparisons.filter(c=>c.view==='game_8')){
        const bytes=fs.readFileSync(path.join(out,'parity',row.drawAudit.file));
        assert.equal(row.drawAudit.sha256,createHash('sha256').update(bytes).digest('hex'));
        assert.match(JSON.parse(gunzipSync(bytes)).error,/diagnostic unavailable/);
      }
    }
  }finally{if(saved===undefined)delete process.env.PW_PATH;else process.env.PW_PATH=saved;fs.rmSync(dir,{recursive:true,force:true});}
});
