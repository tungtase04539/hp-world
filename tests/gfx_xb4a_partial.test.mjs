import test from 'node:test';
import assert from 'node:assert/strict';
import { createClouds } from '../js/gfx/sky/clouds.js';
import { createSky2 } from '../js/gfx/sky/sky2.js';
const authored=['clear','overcast','drizzle','fog','humid'];
function partial(){
  const source={image:{width:4,height:4,depth:5}},rows=authored.map(s=>({uid:'XD6/cloud_'+s,maps:{mask:{full:'f',lite:'l'}}}));
  return {source,clouds:createClouds({profile:'T0',texManifest:{rows},textures:{loadArray:async()=>source},seed:19})};
}
test('XB4aFUFU partial ready without prepare always binds nine layers for all state indices',async()=>{
  const {clouds:c}=partial();
  try{
    await c.ready;await Promise.resolve();assert.equal(c.uniforms.gfx4a_cloudArray.value.image.depth,9);
    for(const state of c.states){
      c.update({weather:{state}});const depth=c.uniforms.gfx4a_cloudArray.value.image.depth;
      assert.equal(depth,9);assert.ok(c.uniforms.gfx4a_cloudIndices.value.toArray().every(i=>i>=0&&i<depth));
    }
  }finally{c.dispose();}
});
test('XB4aFUFU prepare reads compact sources separately and merges into the nine-layer sky array',async()=>{
  const {clouds:c,source}=partial(),sky=createSky2({clouds:c,registerWarm:()=>()=>{}});let layer,reads=0;
  const renderer={autoClear:false,getRenderTarget:()=>null,getViewport:v=>v.set(1,2,3,4),getScissor:v=>v.set(1,2,3,4),getScissorTest:()=>true,
    setScissorTest(){},setRenderTarget(){},setViewport(){},setScissor(){},
    render(){
      assert.equal(c.uniforms.gfx4a_cloudArray.value.image.depth,9);
      assert.equal(c.uniforms.gfx4a_decodeArray.value,source);layer=sky.uniforms.gfx4a_rawLayer.value;assert.ok(layer>=0&&layer<5);
    },
    readRenderTargetPixels(_target,_x,_y,_w,_h,pixels){reads++;pixels.fill(30+layer*40);},
  };
  try{
    await sky.prepare(renderer);assert.equal(reads,5);assert.equal(renderer.autoClear,false);assert.equal(sky.uniforms.gfx4a_rawLayer.value,-1);
    assert.equal(c.uniforms.gfx4a_cloudArray.value.image.depth,9);assert.equal(c.info().cpuReady,true);
    for(const [i,state]of authored.entries())assert.ok(Math.abs(c.raw(.2,.3,c.states.indexOf(state))-(30+i*40)/255)<1e-8);
  }finally{sky.dispose();c.dispose();}
});
