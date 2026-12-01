import test from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../js/gfx/sky/clouds.js';
const stats=data=>{let mean=0,square=0;for(const x of data){mean+=x/255;square+=(x/255)**2;}mean/=data.length;return {mean,contrast:Math.sqrt(square/data.length-mean*mean)};};
const reference=Uint8Array.from({length:64*64},(_,i)=>Math.round(255*(.70+.12*Math.sin(i%64*Math.PI/32)*Math.cos(Math.floor(i/64)*Math.PI/32))));
const within=(actual,target)=>{assert.ok(Math.abs(actual.mean/target.mean-1)<=.1);assert.ok(Math.abs(actual.contrast/target.contrast-1)<=.1);};

test('XB4aFUFU style matching reduces mean and contrast mismatch below ten percent',()=>{
  const input=Uint8Array.from({length:4096},(_,i)=>Math.round(255*(.45+.22*Math.sin(i*.19))));
  const result=api.matchFallbackStyle(input,reference);within(stats(result.data),stats(reference));assert.equal(result.adjusted,true);
  const same=api.matchFallbackStyle(reference,reference);assert.equal(same.adjusted,false);assert.deepEqual(same.data,reference);
  assert.deepEqual(api.matchFallbackStyle(input,reference).data,result.data);
});

test('XB4aFUFU partial decoding matches fallback style to comparable authored coverage and preserves authored pixels',async()=>{
  const rows=['clear','overcast'].map(state=>({uid:'XD6/cloud_'+state,maps:{mask:{full:'f',lite:'l'}}}));
  const c=api.createClouds({profile:'T0',seed:19,texManifest:{rows},textures:{loadArray:async()=>({image:{width:64,height:64,depth:2}})}});
  try{
    await c.ready;c.setDecodedLayers([new Uint8Array(4096).fill(10),reference],64,64);
    const data=c.uniforms.gfx4a_cloudArray.value.image.data,plane=256*256,ref=data.subarray(2*plane,3*plane),cold=data.subarray(7*plane,8*plane);
    // Compare the rendered bilinear footprint, including quarter-texel phases.
    const rendered=layer=>Float64Array.from({length:512*512},(_,i)=>255*c.raw((i%512+.5)/512,(Math.floor(i/512)+.5)/512,layer));
    within(stats(rendered(7)),stats(rendered(2)));assert.equal(c.raw(.3,.4,0),10/255);
    const info=c.info().styleMatches.find(row=>row.state==='cold');assert.equal(info.reference,'overcast');assert.equal(info.adjusted,true);
    assert.deepEqual(c.uniforms.gfx4a_cloudArray.value.image.data.subarray(0,plane),new Uint8Array(plane).fill(10));
  }finally{c.dispose();}
});
