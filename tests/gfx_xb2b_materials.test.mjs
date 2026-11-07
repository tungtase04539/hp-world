import test from 'node:test';
import assert from 'node:assert/strict';
import {wetApply} from '../js/gfx/materials/wet.js';
import {windowLit} from '../js/gfx/kits/night.js';
test('XB2b fixed program family and wet/night mirrors',async()=>{
 const {createFacadeCardMaterial,createLod2Material,cardWetApply,cardWindowLit}=await import('../js/gfx/materials/facade_card.js');
 for(const profile of ['T3','T2','T2M','T1','T0'])for(const create of [createFacadeCardMaterial,createLod2Material]){const a=create({profile}),b=create({profile,hourUniform:{value:20},wetUniform:{value:1}});assert.equal(a.customProgramCacheKey(),b.customProgramCacheKey());assert.match(a.customProgramCacheKey(),new RegExp('^gfx2:xb2:'+(create===createLod2Material?'lod2':'card')+':v1:'+profile+':'));assert.equal(a.vertexColors,true);a.dispose();b.dispose();}
 const params={albedoWetMul:.72,satWetMul:1.1,roughWet:.3,darkPorosity:true,porosity:.6};for(const w of [0,.5,1])assert.deepEqual(cardWetApply({albedoLin:[.4,.2,.1],rough:.7},w,0,true,params),wetApply({albedoLin:[.4,.2,.1],rough:.7},w,0,true,params));
 for(const family of ['tube_old','fr_shop','collective_old','highrise_new'])for(let n=0;n<500;n++)for(const hour of [0,5.5,18,20,23]){const args=['test:'+n,n%7,n%11,hour,{family,floors:7}];assert.deepEqual(cardWindowLit(...args),windowLit(...args));}
});

test('XB2b material warm registration and depth fade stay fixed across instances',async()=>{
 const {createFacadeCardMaterial,createKitLodDepthMaterial}=await import('../js/gfx/materials/facade_card.js');const registrations=[],m=createFacadeCardMaterial({profile:'T3',registerWarm:r=>registrations.push(r)});assert.equal(registrations.length,2);assert.ok(registrations.every(r=>r.material&&r.profiles[0]==='T3'&&r.targets.length===1));const a=m.userData.depthMaterial,b=createKitLodDepthMaterial({profile:'T3',level:2});assert.equal(a.customProgramCacheKey(),b.customProgramCacheKey());assert.equal(a.userData.uniforms.kitFade.value,m.userData.uniforms.kitFade.value);m.dispose();b.dispose();
});
test('XB2b CIEDE2000 uses the published reference pair',async()=>{
 const {deltaE2000}=await import('../tools/qa/gfx/xb2b_probe.mjs');assert.ok(Math.abs(deltaE2000([50,2.6772,-79.7751],[50,0,-82.7485])-2.0425)<.00005);assert.equal(deltaE2000([50,0,0],[50,0,0]),0);
});
