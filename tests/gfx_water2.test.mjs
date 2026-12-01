import test from 'node:test';import assert from 'node:assert/strict';
import { applyWater2,setWaterReflectionSource } from '../js/gfx/water/water2.js';
import { buildFixture } from '../tools/qa/gfx/xb6_shader_sha.mjs';
import { compileMaterial } from '../tools/qa/gfx/xb6_shader_sha.mjs';
import * as THREE from 'three';
test('XB6 water: token colours, profile ripple variants and reflection seam',async()=>{
 for(const profile of ['T3','T2','T2M','T1','T0']){
 const {materials}=await buildFixture(undefined,false);const mat=materials.find(m=>m[0]==='water')[1];applyWater2(mat,{profile});const sh=compileMaterial(THREE,mat,'standard');assert.equal(sh.fragmentShader.includes('xb6RippleNormal'),['T3','T2','T2M'].includes(profile));assert.equal(mat.color.getHexString(),'5a5634');assert.ok(sh.uniforms.uLakeCol);assert.match(mat.customProgramCacheKey(),/xb6-water/);
 }
 setWaterReflectionSource(new THREE.Texture());setWaterReflectionSource(null);
});

test('XB6 rain has no target/pass and T2M has half analytic density',async()=>{
 const {rippleDensity,RIPPLES_GLSL}=await import('../js/gfx/water/ripples.js');assert.deepEqual(['T3','T2','T2M','T1','T0'].map(rippleDensity),[1,1,.5,0,0]);assert.match(RIPPLES_GLSL,/time\/0\.6/);assert.match(RIPPLES_GLSL,/age\*0\.12/);
 const {leafLightGLSL}=await import('../js/gfx/veg/leaf_light.js');assert.ok(leafLightGLSL('T3').includes('getShadow('));assert.ok(!leafLightGLSL('T2M').includes('getShadow('));assert.ok(!leafLightGLSL('T1').includes('vec3 xbT'));assert.equal(leafLightGLSL('T0'),'#include <lights_fragment_end>');assert.ok(leafLightGLSL('T3').includes('0.4170096'));
});
