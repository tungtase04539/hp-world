import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib, MeshLambertMaterial, MeshPhongMaterial, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, MeshDepthMaterial, MeshDistanceMaterial, ShaderMaterial, RawShaderMaterial } from 'three';
import { createClouds, coverageMask, windAt } from '../js/gfx/sky/clouds.js';
import { createCloudShadow } from '../js/gfx/sky/cloud_shadow.js';
import { sunDirectionAt } from '../js/gfx/sky/tod.js';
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
test('XB4aFU five authored states keep their layers beside four deterministic fallback states',async()=>{
  const states=['clear','cloudy','overcast','drizzle','showers','thunderstorm','fog','cold','humid'],authored=['clear','overcast','drizzle','fog','humid'],missing=states.filter(s=>!authored.includes(s));
  let selected;const texture={image:{width:256,height:256,depth:5}},textures={loadArray:async(rows,map)=>{selected={uids:rows.map(r=>r.uid),map};return texture;}};
  const rows=authored.toReversed().map(s=>({uid:'XD6/cloud_'+s,maps:{mask:{full:'f',lite:'l'}}})),c=createClouds({profile:'T0',textures,texManifest:{rows},seed:19}),reference=createClouds({profile:'T0',seed:19});
  try{
    await c.ready;assert.deepEqual(selected,{uids:authored.map(s=>'XD6/cloud_'+s),map:'mask'});assert.deepEqual(c.info().fallback,{states:missing});assert.equal(c.info().cpuReady,false);
    const layers=authored.map((s,i)=>new Uint8Array(256*256).fill(30+i*40));c.setDecodedLayers(layers,256,256);
    const merged=c.uniforms.gfx4a_cloudArray.value;assert.equal(merged.image.depth,9);assert.equal(c.info().cpuReady,true);
    for(const [i,state]of states.entries())for(const [u,v]of [[.371,.721],[.013,.887]]){
      const a=authored.indexOf(state),expected=a<0?reference.raw(u,v,i):(30+a*40)/255;close(c.raw(u,v,i),expected);if(a>=0)assert.equal(merged.image.data[i*256*256],30+a*40);
    }
    c.update(frame('cloudy',{from:'clear',transitionStart:0,transitionEnd:60000,now:30000}));const pair=c.samplePair(.371,.721);close(pair.mask,(pair.a+pair.b)/2);close(pair.a,coverageMask(30/255,.15,.12));
    assert.deepEqual(c.info().fallback,{states:missing});
  }finally{c.dispose();reference.dispose();}
});
test('XB4aFU a failed partial array load retains all deterministic fallback layers',async()=>{
  const rows=[{uid:'XD6/cloud_clear',maps:{mask:{full:'f',lite:'l'}}}],c=createClouds({profile:'T0',texManifest:{rows},textures:{loadArray:async()=>{throw Error('decode failed');}}});
  try{await c.ready;assert.equal(c.info().fallback,true);assert.equal(c.info().loadError,'decode failed');assert.equal(c.info().cpuReady,true);assert.ok(Number.isFinite(c.samplePair(.2,.3).mask));}finally{c.dispose();}
});
test('XB4aFU fallback has at least five connected cloud masses across its 6000m T3/T2 tile',t=>{
  const size=512,sun=sunDirectionAt(15.5,278);
  for(const profile of ['T3','T2'])for(const seed of [0x58423441,19]){
    const c=createClouds({profile,seed});try{
      c.update(frame('cloudy'));const shadow=createCloudShadow({clouds:c,profile});shadow.update({sunDir:sun});const p=c.uniforms.gfx4a_cloudProjection.value,lod=shadow.uniforms.gfx4a_shadowLod.value,mask=new Uint8Array(size*size),seen=new Uint8Array(size*size),queue=new Int32Array(size*size);
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){const wx=-3000+(x+.5)/size*6000,wz=3000-(y+.5)/size*6000;mask[y*size+x]=c.samplePair((wx+sun[0]/sun[1]*p.x)/p.y,(wz+sun[2]/sun[1]*p.x)/p.y,lod).mask>=.5?1:0;}
      let count=0;for(let start=0;start<mask.length;start++){
        if(seen[start]||!mask[start])continue;let front=0,back=1;seen[start]=1;queue[0]=start;
        while(front<back){const at=queue[front++],x=at%size,y=Math.floor(at/size);for(const next of [x?at-1:-1,x<size-1?at+1:-1,y?at-size:-1,y<size-1?at+size:-1])if(next>=0&&!seen[next]&&mask[next]){seen[next]=1;queue[back++]=next;}}
        if(back>=4)count++;
      }
      t.diagnostic(JSON.stringify({profile,seed,connectedPatches:count}));
      assert.ok(count>=5,`${profile}, seed=${seed}: ${count} patches (minimum area 4 pixels)`);
    }finally{c.dispose();}
  }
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
