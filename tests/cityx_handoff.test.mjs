import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('../tools/cityx_node_loader.mjs',import.meta.url);
const THREE=await import('three');
const {createCityxHandoff,patchCityxDetail,cloneCityxMaterial,cityxDepthMaterial,CITYX_MASK}=await import('../js/cityx_handoff.js');
test('cell materials reuse textures without serializing diagnostic pixel buffers',()=>{
  const base=new THREE.MeshPhongMaterial(),tex=new THREE.Texture();let copies=0;
  tex.toJSON=()=>{copies++;throw Error('large texture must remain shared');};
  base.map=tex;base.userData.tex=tex;base.alphaTest=.42;const callback=base.onBeforeCompile;
  const m=cloneCityxMaterial(base);
  assert.equal(copies,0);assert.equal(m.map,tex);assert.equal(base.userData.tex,tex);
  assert.equal(m.onBeforeCompile,callback);assert.deepEqual(m.userData,{});
  assert.equal(m.alphaTest,.42,'prototype material accessors survive the safe copy');
  m.dispose();base.dispose();tex.dispose();
});
test('actual GPU mask fades in a complete cell and restores HLOD before disposal',()=>{
  const h=createCityxHandoff(),data=h.uniform.value.image.data;
  const index=(x,z)=>((z-CITYX_MASK.z)*CITYX_MASK.width+x-CITYX_MASK.x)*4;
  h.add('0,4');assert.equal(data[index(0,4)],0);
  h.update(.225);assert.equal(data[index(0,4)],128);assert.equal(h.stats().transitioning,1);
  h.update(.225);assert.equal(data[index(0,4)],255);assert.equal(h.stats().transitioning,0);
  let removed=0;h.remove('0,4',()=>removed++);assert.equal(data[index(0,4)],255);
  h.update(.225);assert.equal(data[index(0,4)],128);assert.equal(removed,0);
  h.update(.225);assert.equal(data[index(0,4)],0);assert.equal(h.stats().cells,0);assert.equal(removed,1);
  h.update(1);assert.equal(removed,1);
  h.add('10,-3');h.update(1);assert.equal(data.some(x=>x!==0),false,'out of bounds x cannot wrap into next row');
  h.dispose();
});

test('reselecting a fading cell reverses from its current mask and cancels the old completion',()=>{
  const h=createCityxHandoff(),data=h.uniform.value.image.data;
  const i=((4-CITYX_MASK.z)*CITYX_MASK.width-CITYX_MASK.x)*4;let removed=0;
  h.add('0,4');h.update(.45);h.remove('0,4',()=>removed++);h.update(.225);
  const halfway=data[i];h.add('0,4');assert.equal(data[i],halfway);
  h.update(.225);assert.equal(data[i],255);assert.equal(removed,0);
  h.remove('0,4',()=>removed++);h.update(.45);assert.equal(removed,1);assert.equal(data[i],0);h.dispose();
});
test('detail shader shares the HLOD mask, clips crossing footprints by cell and handles instances',()=>{
  const h=createCityxHandoff(),m=new THREE.MeshLambertMaterial();let inherited=0;
  m.onBeforeCompile=()=>inherited++;
  patchCityxDetail(m,h,{x:-1,z:6},{ground:true,minRadius:1849});
  const s={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <alphatest_fragment>'};
  m.onBeforeCompile(s,{});assert.equal(inherited,1);assert.equal(s.uniforms.uCityxMask,h.uniform);
  assert.deepEqual(s.uniforms.uCityxCell.value.toArray(),[-1,6]);
  assert.match(s.vertexShader,/instanceMatrix\*cityxPosition/);
  assert.match(s.fragmentShader,/if\(any\(notEqual\(cell,uCityxCell\)\)\)discard/);
  assert.match(s.fragmentShader,/cityxNoise\(\)>=cityxFade\(vCityxXZ\)/);
  assert.match(s.fragmentShader,/length\(vCityxXZ\)<1600/);
  assert.match(s.fragmentShader,/length\(vCityxXZ\)<=1849/);
  m.dispose();h.dispose();
});
test('instanced props use one cell fade without dropping a neighbouring instance',()=>{
  const h=createCityxHandoff(),m=new THREE.MeshLambertMaterial();patchCityxDetail(m,h,{x:2,z:4},{anchorCell:true});
  const s={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <alphatest_fragment>'};m.onBeforeCompile(s,{});
  assert.doesNotMatch(s.fragmentShader,/notEqual\(cell,uCityxCell\)/);assert.match(s.fragmentShader,/cityxFade\(\(uCityxCell\+\.5\)\*450\.0/);m.dispose();h.dispose();
});

test('leaf shadow depth shares cutout and ownership, then disposes without freeing the shared texture',()=>{
  const h=createCityxHandoff(),texture=new THREE.Texture(),source=new THREE.MeshLambertMaterial({map:texture,alphaTest:.42,side:THREE.DoubleSide});
  const m=cityxDepthMaterial(source,h,{x:-1,z:6},{anchorCell:true});let freed=0;texture.addEventListener('dispose',()=>freed++);
  assert.equal(m.map,texture);assert.equal(m.alphaTest,.42);assert.equal(m.side,THREE.DoubleSide);
  assert.equal(m.depthPacking,THREE.RGBADepthPacking);
  const s={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <alphatest_fragment>'};m.onBeforeCompile(s,{});
  assert.equal(s.uniforms.uCityxMask,h.uniform);assert.match(s.fragmentShader,/cityxFade\(\(uCityxCell\+\.5\)\*450\.0/);
  m.dispose();assert.equal(freed,0);source.dispose();texture.dispose();h.dispose();assert.equal(freed,1);
});
test('depth shader writes vCityxXZ after project_vertex',()=>{
  const h=createCityxHandoff(),source=new THREE.MeshDepthMaterial();
  const m=cityxDepthMaterial(source,h,{x:0,z:0});
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.depth.vertexShader,fragmentShader:THREE.ShaderLib.depth.fragmentShader};
  m.onBeforeCompile(shader,{});
  const project=shader.vertexShader.indexOf('#include <project_vertex>'),assign=shader.vertexShader.indexOf('vCityxXZ=(modelMatrix*cityxPosition).xz');
  assert.ok(project>=0);assert.ok(assign>project,'shadow varying must be assigned after project_vertex');
  assert.match(shader.vertexShader,/cityxPosition=instanceMatrix\*cityxPosition/);
  m.dispose();source.dispose();h.dispose();
});
