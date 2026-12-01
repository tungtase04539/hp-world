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
test('XB2b depth source and key ignore colour-only chunk registrations',async()=>{
 const {createKitLodDepthMaterial}=await import('../js/gfx/materials/facade_card.js');
 const {createChunks}=await import('../js/gfx/materials/chunks.js');
 const chunks=createChunks();chunks.register('fog',{id:'colour-only',code:'gl_FragColor.rgb*=.9;'});
 const a=createKitLodDepthMaterial({profile:'T2',chunks}),b=createKitLodDepthMaterial({profile:'T2'});
 const source=material=>{const shader={uniforms:{},vertexShader:'#include <common>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <clipping_planes_fragment>'};material.onBeforeCompile(shader);return [shader.vertexShader,shader.fragmentShader];};
 assert.equal(a.customProgramCacheKey(),b.customProgramCacheKey());
 assert.deepEqual(source(a),source(b));
 a.dispose();b.dispose();
});
test('XB2b CIEDE2000 uses the published reference pair',async()=>{
 const {deltaE2000}=await import('../tools/qa/gfx/xb2b_probe.mjs');assert.ok(Math.abs(deltaE2000([50,2.6772,-79.7751],[50,0,-82.7485])-2.0425)<.00005);assert.equal(deltaE2000([50,0,0],[50,0,0]),0);
});

test('XB2b flat shutter and glass rectangles retain canonical PBR data and depth',async()=>{
 const {fixture,catalog}=await import('./fixtures/gfx_xb2a/inputs.mjs');
 const {cardMaterialCells,buildLod1Chunks}=await import('../js/gfx/kits/lod1.js');
 const {buildBuildingChunks}=await import('../js/gfx/kits/lod0.js');
 const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs');
 const {createCardFaceTable,CARD_FACE_HEADER_TEXELS}=await import('../js/gfx/materials/facade_card.js');
 let metals=0;
 for(const family of ['tube_old','tube_90s','fr_shop'])for(const profile of ['T3','T1']){
  const input=fixture(family),cells=cardMaterialCells(input,{profile,catalog});
  const l0=buildBuildingChunks(input,{profile,catalog}),cards=await planCards({inputs:[input],materials:catalog});
  for(const cell of cells){
   const source=l0.chunks.find(c=>c.uids.includes(cell.uid));assert.ok(source);
   for(const point of cell.vertices)assert.ok(Array.from({length:source.positions.length/3},(_,i)=>Array.from(source.positions.slice(i*3,i*3+3))).some(p=>p.every((v,i)=>Math.abs(v-point[i])<1e-5)));
   assert.ok(cell.albedo.every(Number.isFinite));
   if(cell.uid==='flat:metal'){assert.equal(cell.metal,1);assert.equal(cell.rough,.3);metals++;}
  }
  const built=buildLod1Chunks(input,{profile,cards,catalog});
  for(const chunk of built.chunks.filter(c=>c.cardFaces)){
   const faces=chunk.cardFaces,table=createCardFaceTable(faces),data=table.image.data;
   for(let i=0;i<faces.length;i++){
    const header=i*CARD_FACE_HEADER_TEXELS*4;
    assert.equal(data[header+7],faces[i].materials.length);
    const offset=data[header+6];
    for(let j=0;j<faces[i].materials.length;j++){
     const source=faces[i].materials[j];
     assert.equal(data[(offset+j*4+1)*4+3],Math.fround(source.metal));
     assert.equal(data[(offset+j*4+3)*4+3],Math.fround(source.surface[3]));
    }
   }
   table.dispose();
  }
 }
 assert.ok(metals>0,'fixture shutters exercise the metal response');
});

test('XB2b display and token fallback metadata reuse LOD0 paints without overriding authored rows',async()=>{
 const {fixture,catalog}=await import('./fixtures/gfx_xb2a/inputs.mjs');
 const {cardDisplayCells,cardMaterialCells}=await import('../js/gfx/kits/lod1.js');
 const {buildBuildingChunks}=await import('../js/gfx/kits/lod0.js');
 let displays=0,tokenParts=0;
 for(const family of ['tube_old','tube_90s','fr_shop']){
  const input=fixture(family),profile='T3',l0=buildBuildingChunks(input,{profile,catalog});
  for(const cell of cardDisplayCells(input,{profile,catalog})){
   const vertices=cell.vertices.flat();
   let found=false;
   for(let v=0;v<l0.emit.positions.length/3;v+=4){
    const points=Array.from(l0.emit.positions.slice(v*3,(v+4)*3));
    if(!points.every((x,i)=>Math.abs(x-vertices[i])<1e-5))continue;
    assert.equal(l0.emit.kitWin[v],cell.hash);
    assert.deepEqual(Array.from(l0.emit.gfxTint.slice(v*3,v*3+3)),cell.tint);
    assert.deepEqual(Array.from(l0.emit.kitGlow.slice(v*4,v*4+4)),cell.glow);
    assert.deepEqual(Array.from(l0.emit.kitFX.slice(v*4,v*4+4)),cell.fx);
    found=true;break;
   }
   assert.ok(found,cell.key);displays++;
  }
  const authored=cardMaterialCells(input,{profile,catalog});
  assert.ok(authored.every(cell=>cell.uid.startsWith('flat:')));
  const fallback={...catalog,materials:catalog.materials.map(row=>({...row,cardTokenFallback:true}))};
  tokenParts+=cardMaterialCells(input,{profile,catalog:fallback}).filter(cell=>!cell.uid.startsWith('flat:')).length;
 }
 assert.ok(displays>0);
 assert.ok(tokenParts>0);
});
