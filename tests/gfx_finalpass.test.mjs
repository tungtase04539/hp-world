import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFinalPass2, finalVariants } from '../js/gfx/finalpass.js';
import { createLutDriver } from '../js/gfx/lut.js';
import { LUT_DATA } from '../js/gfx/lut_data.js';
test('X0d final profiles have stable AA/tap variants and uniform sharpen',()=>{
 for(const [id,aa,taps] of [['T3','MSAA',3],['T2','MSAA',3],['T2M','FXAA',1],['T1','FXAA',1],['T0','none',1]]) {
  const lut=createLutDriver({data:LUT_DATA,taps}),p=createFinalPass2({profile:id,lut});
  assert.equal(p.aa,aa);assert.equal(p.lutTaps,taps);assert.ok(finalVariants(id).length>=1);
  const source=p.material.fragmentShader;assert.match(source,/#include <tonemapping_pars_fragment>/);assert.match(source,/CustomToneMapping/);assert.match(source,/sampler3D/);assert.doesNotMatch(source,/vec3 ACESFilmicToneMapping/);
  const key=JSON.stringify(p.material.defines);p.setSharpen(.2);assert.equal(JSON.stringify(p.material.defines),key);assert.equal(p.material.uniforms.uSharpen.value,.2);p.dispose();lut.dispose();
 }
});
test('X0d runtime modules do not fetch or contain prohibited source references',()=>{
 for(const name of ['index','flags','profile','microbench','governor','dynres','rtpool','finalpass','lut','lut_data','warmup']){
  const s=readFileSync(`js/gfx/${name}.js`,'utf8');assert.doesNotMatch(s,/\bfetch\s*\(|XMLHttpRequest|WebSocket|Google|Street View|audit\//);
 }
});
