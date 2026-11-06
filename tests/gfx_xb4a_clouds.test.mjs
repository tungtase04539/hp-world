import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib, MeshLambertMaterial, MeshPhongMaterial, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, MeshDepthMaterial, MeshDistanceMaterial, ShaderMaterial, RawShaderMaterial } from 'three';
import { createClouds, coverageMask, windAt } from '../js/gfx/sky/clouds.js';
import { createCloudShadow } from '../js/gfx/sky/cloud_shadow.js';
const close=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<=e,`${a} vs ${b}`);
const frame=(state,extra={})=>({dt:0,gameDt:0,weather:{state,season:'autumn',wind:.2,...extra}});

test('XB4a cloud remap is XD6 smoothstep, not a raw density cross-fade',()=>{
  close(coverageMask(.45,.55,.14),.5);close(coverageMask(0,.55,.14),0);close(coverageMask(1,.55,.14),1);
  const c=createClouds({profile:'T0',seed:19});c.update(frame('clear'));const old=c.sample(.371,.721);c.update(frame('showers',{from:'clear',transitionStart:0,transitionEnd:60000,now:30000}));const mid=c.sample(.371,.721);c.update(frame('showers'));const end=c.sample(.371,.721);close(mid,(old+end)/2);c.dispose();
});
test('XB4a fallback is deterministic, profiles set resolution, T0 is static',()=>{
  const a=createClouds({profile:'T0',seed:123}),b=createClouds({profile:'T0',seed:123});assert.equal(a.info().fallback,true);assert.equal(a.info().resolution,256);assert.deepEqual(a.info().states,['clear','cloudy','overcast','drizzle','showers','thunderstorm','fog','cold','humid']);
  for(let i=0;i<20;i++)close(a.raw(i/23,i/27,1),b.raw(i/23,i/27,1));a.update({...frame('cloudy'),gameDt:10});assert.deepEqual(a.info().offsetM,[0,0]);a.dispose();b.dispose();
});
test('XB4a remapped mean cover changes at most .05 per second over a forced transition',()=>{
  const c=createClouds({profile:'T0',seed:45});c.update(frame('clear'));let prev;
  for(let s=0;s<=60;s++){c.update({...frame('showers'),dt:s?1:0});let mean=0;for(let j=0;j<16;j++)for(let i=0;i<16;i++)mean+=c.sample((i+.5)/16,(j+.5)/16)/256;if(prev!=null)assert.ok(Math.abs(mean-prev)<=.05);prev=mean;}assert.equal(c.info().transition,1);c.dispose();
});
test('XB4a wind follows meteorological directions and game time only',()=>{
  for(const[season,state,deg]of[['summer','clear',135],['winter','clear',45],['autumn','cold',45],['spring','cloudy',90]]){const w=windAt({season,state,wind:.2});assert.equal(w.fromDeg,deg);close(Math.hypot(w.x,w.z),w.speedMs);}
  const c=createClouds({profile:'T1',seed:4});c.update({...frame('cloudy'),gameDt:10});const p=c.info().offsetM;close(Math.hypot(...p),50);c.update({...frame('cloudy'),dt:60,gameDt:0});assert.deepEqual(c.info().offsetM,p);c.dispose();
});
test('XB4a complete manifests use X0e loadArray in STATES order; incomplete ones fall back',async()=>{
  let selected;const texture={image:{width:256,height:256,depth:9},dispose(){}};const textures={loadArray:async(rows,map)=>{selected={uids:rows.map(r=>r.uid),map};return texture;}};
  const states=['clear','cloudy','overcast','drizzle','showers','thunderstorm','fog','cold','humid'];const rows=states.toReversed().map(s=>({uid:'XD6/cloud_'+s,maps:{mask:{full:'a',lite:'b'}}}));
  const c=createClouds({profile:'T0',textures,texManifest:{rows},seed:1});await c.ready;assert.deepEqual(selected,{uids:states.map(s=>'XD6/cloud_'+s),map:'mask'});assert.equal(c.info().fallback,false);c.dispose();
});
test('XB4a shadow sample projects world xz and matches its mip-sampled CPU mask',()=>{
  const c=createClouds({profile:'T0',seed:7});c.update(frame('cloudy'));const sh=createCloudShadow({clouds:c,profile:'T0'}),sun={x:.3,y:.8,z:.4};sh.update({sunDir:sun});
  const x=137,z=-91,lod=sh.uniforms.gfx4a_shadowLod.value,expected=c.sample((x+.3/.8*1600)/6000,(z+.4/.8*1600)/6000,lod),v=sh.sample(x,z,sun);
  close(v.mask,expected);close(v.direct,1-.78*expected);close(v.ambient,1-.10*expected);assert.deepEqual(sh.sample(x,z,{x:1,y:.02,z:0}),{mask:0,direct:1,ambient:1});c.dispose();
});
test('XB4a patch includes are exact, idempotent, uniform references shared, cache key stable',()=>{
  const c=createClouds({profile:'T0',seed:2}),s=createCloudShadow({clouds:c,profile:'T0'}),p=s.patch;
  for(const T of [MeshLambertMaterial,MeshPhongMaterial,MeshStandardMaterial,MeshPhysicalMaterial]){const m=new T();assert.equal(p.appliesTo(m),true);m.dispose();}
  for(const T of [MeshBasicMaterial,MeshDepthMaterial,MeshDistanceMaterial,ShaderMaterial,RawShaderMaterial]){const m=new T();assert.equal(p.appliesTo(m),false);m.dispose();}
  for(const name of ['lambert','phong','standard','physical']){const shader={vertexShader:ShaderLib[name].vertexShader,fragmentShader:ShaderLib[name].fragmentShader,uniforms:{}};const key=p.cacheKey;p.transform(shader);const once=shader.fragmentShader;p.transform(shader);assert.equal(shader.fragmentShader,once);assert.equal(p.cacheKey,key);for(const[k,v]of Object.entries(p.uniforms))assert.equal(shader.uniforms[k],v);assert.ok(!shader.vertexShader.includes('varying gfx4a'));}
  assert.throws(()=>p.transform({fragmentShader:'#include <common>',uniforms:{}}),/xb4a: missing <lights_fragment_end>/);
  assert.throws(()=>p.transform({fragmentShader:'#include <common>\n#include <lights_fragment_end>\n#include <lights_fragment_end>',uniforms:{}}),/xb4a: missing <lights_fragment_end>/);
  assert.deepEqual(p.xb3Chunks.map(c=>c.slot),['frag_pars','light_end']);assert.ok(!/uniform\s/.test(p.xb3Chunks[1].code));assert.equal((p.xb3Chunks[1].code.match(/gfx4a_/g)||[]).length>0,true);c.dispose();
});
