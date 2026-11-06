import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto,createHash} from 'node:crypto';
import {patchSignInstallTraceSource,probePlan,captureParityDiagnosticsInPage} from '../tools/qa/gfx/xb10_probe.mjs';

test('XB10a sign trace observes accepted packets without changing counters, slots, fade times or results',()=>{
  const source=`function install(packet) {
    const {id,cell,now}=packet;
    if(owner[cell]!==id)return 'stale';
    const warming=packet.warming;
    born.array[cell]=now/1000-(warming||residency.wanted[id]===2?.35:0);
    stats.drawn++;
    return 'accepted';
  }`;
  const run=code=>{
    const context=vm.createContext({});
    return vm.runInContext(`
      const owner=[7,8],born={array:new Float32Array(2)},residency={wanted:Array(9).fill(0)},stats={drawn:40};
      residency.wanted[7]=1;residency.wanted[8]=2;
      ${code}
      const results=[install({id:7,cell:0,now:1000,warming:false}),install({id:9,cell:0,now:2000,warming:false}),install({id:8,cell:1,now:3000,warming:true})];
      JSON.stringify({results,owner,born:Array.from(born.array),drawn:stats.drawn,events:globalThis.__xb10SignInstalls??null});
    `,context);
  };
  const plain=JSON.parse(run(source)),traced=JSON.parse(run(patchSignInstallTraceSource(source)));
  assert.deepEqual({...traced,events:null},plain);
  assert.equal(traced.drawn,42);
  assert.deepEqual(traced.events,[
    {drawn:41,id:7,cell:0,now:1000,born:traced.born[0],warming:false,wanted:1},
    {drawn:42,id:8,cell:1,now:3000,born:traced.born[1],warming:true,wanted:2},
  ]);
});

test('XB10a sign trace fails closed on anchor drift and leaves the runtime source untouched',()=>{
  const file=new URL('../js/shopsign_atlas.js',import.meta.url),source=fs.readFileSync(file,'utf8');
  assert.notEqual(patchSignInstallTraceSource(source),source);
  assert.equal(fs.readFileSync(file,'utf8'),source);
  for(const [source,count]of [['stats.drawn += 1;',0],['stats.drawn++; stats.drawn++;',2]]){
    assert.throws(()=>patchSignInstallTraceSource(source),new RegExp(`expected exactly one .*found ${count}`));
  }
  const plain=probePlan({mode:'parity'}),debug=probePlan({mode:'parity',diagnostics:true,limit:1,smoke:true});
  assert.deepEqual(debug.parity,plain.parity,'diagnostics preserve the complete strict matrix');
});

function renderHarness({renderThrows=false,textureReadThrows=false,textureGlError=0,uninitializedAO=false,held=true}={}) {
  const T={HalfFloatType:1016,FloatType:1015,UnsignedByteType:1009};
  const calls=[],savedFramebuffer={},savedTarget={},auditFramebuffer={},program={},pixels=new Uint8Array([10,20,30,255,40,50,60,255,70,80,90,255,100,110,120,255]);
  const texture={isTexture:true,name:'source texture',type:T.UnsignedByteType,format:1023,image:{width:2,height:2,data:pixels},generateMipmaps:true};
  let framebuffer=savedFramebuffer,target=savedTarget,draw=0,error=0;
  const gl={CURRENT_PROGRAM:1,ACTIVE_UNIFORMS:2,VIEWPORT:3,FRAMEBUFFER_BINDING:4,FRAMEBUFFER:5,COLOR_ATTACHMENT0:6,TEXTURE_2D:7,FRAMEBUFFER_COMPLETE:8,RGBA:9,HALF_FLOAT:10,UNSIGNED_BYTE:11,VERTEX_SHADER:12,SHADER_TYPE:13,
    getParameter(key){return key===this.CURRENT_PROGRAM?program:key===this.VIEWPORT?[0,0,2,2]:framebuffer;},getProgramParameter:()=>1,
    getAttachedShaders:()=>[{type:12,source:'actual submitted vertex'},{type:14,source:'actual submitted fragment'}],getShaderParameter:shader=>shader.type,getShaderSource:shader=>shader.source,
    getActiveUniform:()=>({name:'exposure'}),getUniformLocation:()=>({}),getUniform:()=>1.18,
    createFramebuffer:()=>auditFramebuffer,deleteFramebuffer:f=>calls.push(['deleteFramebuffer',f]),bindFramebuffer(_kind,f){framebuffer=f;},framebufferTexture2D(){},checkFramebufferStatus(){return this.FRAMEBUFFER_COMPLETE;},
    readPixels(x,y,w,h,_format,_type,buffer){calls.push(['readPixels',x,y,w,h]);if(framebuffer===auditFramebuffer){if(textureReadThrows)throw Error('texture read failed');buffer.fill(7);error=textureGlError;}else buffer.fill(draw);},
    getError(){const result=error;error=0;return result;}};
  const h={THREE:T,scene:{},post:{
    AO:{radius:1},GRADE:{sat:1},finalPass:{material:{uniforms:{toneMappingExposure:{value:1.18}}}},
  }};
  const rt=()=>({width:2,height:2,samples:0,texture:{type:T.HalfFloatType,format:1023}});
  const sceneRT=rt();h.post.scenePass={sceneRT,aoRT:rt(),blurRT:rt(),aoEnabled:true};
  const material={name:'roof',type:'MeshLambertMaterial',color:{toArray:()=>[.1,.2,.3]},map:texture};
  const position=new Float32Array([1,2,3]),geometry={attributes:{position:{array:position,itemSize:3,count:1,normalized:false}}};
  const object={name:'roof mesh',type:'Mesh',matrixWorld:{toArray:()=>[1,0,0,1]}};
  const renderer=h.renderer={domElement:{width:2,height:2},getContext:()=>gl,getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},
    properties:{get:o=>o.texture?(uninitializedAO&&o===h.post.scenePass.aoRT?{}:{__webglFramebuffer:{}}):{__webglTexture:{}}},readRenderTargetPixels(rt,_x,_y,_w,_h,buffer){calls.push(['readTarget',rt]);buffer.fill(17);},renderBufferDirect(){draw++;}};
  const original=renderer.renderBufferDirect;
  h.post.composer={readBuffer:rt(),writeBuffer:rt(),render(){target=sceneRT;renderer.renderBufferDirect({},h.scene,geometry,material,object,null);if(renderThrows)throw Error('render failed');position[0]=99;renderer.renderBufferDirect({},h.scene,geometry,material,object,null);}};
  const context=vm.createContext({__hp:h,__goldenClock:{state:()=>({held})},crypto:webcrypto,TextEncoder,btoa:s=>Buffer.from(s,'binary').toString('base64')});
  const capture=bbox=>{context.options={bbox};return vm.runInContext('('+captureParityDiagnosticsInPage.toString()+')(options)',context);};
  return {capture,calls,pixels,original,renderer,restored:()=>renderer.renderBufferDirect===original&&target===savedTarget&&framebuffer===savedFramebuffer};
}

test('XB10a render diagnostic retains actual buffers, uniforms and texture mips, and restores renderer/GL state',async()=>{
  const h=renderHarness(),r=await h.capture({x:1,y:0,width:1,height:1});
  assert.equal(h.restored(),true);
  assert.equal(r.targets.length,5);assert.equal(r.draws.length,2);assert.equal(r.textures.length,1);
  assert.deepEqual(JSON.parse(JSON.stringify(r.draws[0].bboxFramebuffer)),{x:1,y:1,width:1,height:1},'top-left PNG coordinates map to the bottom-left framebuffer');
  assert.equal(r.draws[0].uniforms.exposure,1.18);assert.notEqual(r.draws[0].rgbaSha256,r.draws[1].rgbaSha256);
  assert.equal(r.programs[0].sha256,createHash('sha256').update(JSON.stringify({vertex:['actual submitted vertex'],fragment:['actual submitted fragment']})).digest('hex'));
  assert.equal(r.geometries[0].attributes.position.sha256,createHash('sha256').update(new Uint8Array(new Float32Array([1,2,3]).buffer)).digest('hex'),'attribute bytes belong to the observed draw, before later mutations');
  assert.notEqual(r.geometries[0].attributes.position.sha256,r.geometries[1].attributes.position.sha256,'a later draw retains its own attribute snapshot');
  assert.equal(r.textures[0].cpuSha256,createHash('sha256').update(h.pixels).digest('hex'));
  assert.deepEqual(Array.from(r.textures[0].gpuMips,m=>m.level),[0,1]);
  assert.ok(r.textures[0].gpuMips.every(m=>m.glError===0&&/^[a-f0-9]{64}$/.test(m.sha256)));
  assert.equal(Buffer.from(r.targets[0].pixels,'base64').length,2*2*4*2);
});

test('XB10a render diagnostic restores state on rendering/texture failures and never hashes a failed GL read as valid',async()=>{
  const render=renderHarness({renderThrows:true});
  await assert.rejects(render.capture({x:0,y:0,width:1,height:1}),/render failed/);assert.equal(render.restored(),true);
  const texture=renderHarness({textureReadThrows:true}),unreadable=await texture.capture({x:0,y:0,width:1,height:1});
  assert.match(unreadable.textures[0].gpuError,/texture read failed/);assert.equal(texture.restored(),true);
  const failedGl=renderHarness({textureGlError:1282}),failed=await failedGl.capture({x:0,y:0,width:1,height:1});
  assert.ok(failed.textures[0].gpuMips.every(m=>m.glError===1282&&m.sha256===null));assert.equal(failedGl.restored(),true);
  const absent=renderHarness({uninitializedAO:true}),uninitialized=await absent.capture({x:0,y:0,width:1,height:1}),ao=uninitialized.targets.find(t=>t.name==='aoRT');
  assert.equal(ao.sha256,null);assert.equal(ao.pixels,null);assert.match(ao.error,/framebuffer unavailable/);
  assert.equal(absent.calls.filter(c=>c[0]==='readTarget').length,4,'an uninitialized target must not appear as an invented zero buffer');
});

test('XB10a render diagnostic rejects a live clock and rectangles outside the captured canvas before rendering',async()=>{
  const live=renderHarness({held:false});await assert.rejects(live.capture({x:0,y:0,width:1,height:1}),/held clock/);assert.equal(live.calls.length,0);
  const h=renderHarness();
  for(const bbox of [{},null,{x:0,y:0,width:1},{x:-1,y:0,width:1,height:1},{x:1,y:0,width:2,height:1},{x:0,y:0,width:1.5,height:1}])await assert.rejects(h.capture(bbox),/rectangle/);
  assert.equal(h.calls.length,0);assert.equal(h.restored(),true);
});
