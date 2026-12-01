import test from 'node:test';
import assert from 'node:assert/strict';
const flash=await import('../js/gfx/sky/flash.js').catch(error=>{if(error.code==='ERR_MODULE_NOT_FOUND')return {};throw error;});
import { skyColorJS, createSky2 } from '../js/gfx/sky/sky2.js';
import { createClouds } from '../js/gfx/sky/clouds.js';

test('XB4aFUFU flash envelope has a 40ms attack, 160ms release and a smaller seeded second pulse',()=>{
  const curve=Array.from({length:601},(_,ms)=>flash.flashEnvelope(ms,19));
  assert.equal(curve[0],0);
  for(let ms=1;ms<=40;ms++)assert.ok(curve[ms]>=curve[ms-1]);
  assert.equal(curve[40],1);
  for(let ms=41;ms<=200;ms++)assert.ok(curve[ms]<=curve[ms-1]);
  assert.equal(curve[200],0);
  const second=Math.max(...curve.slice(201));assert.ok(second>0&&second<1);
  assert.equal(curve.at(-1),0);assert.equal(flash.flashEnvelope(-1,19),0);
  assert.deepEqual(curve,Array.from({length:601},(_,ms)=>flash.flashEnvelope(ms,19)));
  assert.notDeepEqual(curve,Array.from({length:601},(_,ms)=>flash.flashEnvelope(ms,20)));
});

test('XB4aFUFU flash driver samples the pure envelope without changing setFlash semantics',()=>{
  const calls=[],driver=flash.createFlashDriver({sky2:{setFlash:(...args)=>calls.push(args)},seed:19});
  driver.trigger(1000,.7);driver.update(1040);assert.deepEqual(calls.at(-1),[1,.7]);
  driver.update(1120);assert.deepEqual(calls.at(-1),[flash.flashEnvelope(120,19),.7]);
  driver.update(1600);assert.deepEqual(calls.at(-1),[0,.7]);
});

test('XB4aFUFU flash tapers continuously in azimuth and height and lights opaque cloud in-scatter',()=>{
  const uniforms={uGain:{value:1},uSat:{value:1},uHaze:{value:0},gfx4a_flash:{value:0},gfx4a_flashAz:{value:0}};
  const delta=(degrees,y=.5,clouds)=>{
    const a=degrees*Math.PI/180,r=Math.sqrt(1-y*y),direction=[Math.sin(a)*r,y,-Math.cos(a)*r];
    uniforms.gfx4a_flash.value=0;const base=skyColorJS(direction,{hours:12,uniforms,clouds});
    uniforms.gfx4a_flash.value=1;return skyColorJS(direction,{hours:12,uniforms,clouds})[0]-base[0];
  };
  assert.ok(Math.abs(delta(0)-6)<1e-9);
  assert.ok(delta(20)>0&&delta(20)<6);
  assert.ok(delta(39.9)<.001);assert.equal(delta(40.1),0);
  assert.ok(delta(0,.9)<delta(0));assert.ok(delta(0,.01)<delta(0));
  const clouds=createClouds({profile:'T0',seed:19}),sky=createSky2({clouds,registerWarm:()=>()=>{}});
  try{
    clouds.setDecodedLayers(Array.from({length:9},()=>new Uint8Array(16).fill(255)),4,4);
    clouds.update({weather:{state:'cloudy'}});
    assert.ok(Math.abs(delta(0,.5,clouds)-6)<1e-9);
    assert.ok(delta(20,.5,clouds)<6);
    sky.setFlash(3,.7);assert.equal(sky.info().flash,1);assert.equal(sky.envMaterial.uniforms.gfx4a_flash,sky.uniforms.gfx4a_flash);
    sky.setFlash(NaN);assert.equal(sky.info().flash,0);
  }finally{sky.dispose();clouds.dispose();}
});
