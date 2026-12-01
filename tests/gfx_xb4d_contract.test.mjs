import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { ShaderLib, MeshLambertMaterial, MeshPhongMaterial, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, PerspectiveCamera, DataArrayTexture } from 'three';
import { createPuddles, RIPPLES_GLSL, lampStreakGeometry, puddleWeight, maskClassFor } from '../js/gfx/weather/puddles.js';
import { createFog2Pass } from '../js/gfx/weather/fog2.js';
import { createSsrLite, edgeFade } from '../js/gfx/weather/ssr_lite.js';
import { createWetState } from '../js/gfx/weather/wetness.js';
import { installWeather2 } from '../js/gfx/weather/index.js';

test('XB4d new modules import without DOM and contain only authorised imports, no runtime consumers',()=>{
 // The vendored engine itself checks window at import. Guard our modules after loading that dependency.
 const names=['weather_data','wetness','puddles','ssr_lite','fog2','lightning','index'];const code=`import {register} from 'node:module';register('./tests/net/loader.mjs',import.meta.url);await import('three');await import('three/addons/postprocessing/Pass.js');for(const k of ['window','document','matchMedia'])Object.defineProperty(globalThis,k,{get(){throw Error(k+' at import');}});for(const n of ${JSON.stringify(names)})await import('./js/gfx/weather/'+n+'.js');`;
 const run=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:15000});assert.equal(run.status,0,run.stderr);
 for(const n of names){const s=fs.readFileSync(new URL('../js/gfx/weather/'+n+'.js',import.meta.url),'utf8');assert.doesNotMatch(s,/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/);for(const m of s.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)){assert.ok(m[1]==='three'||m[1].startsWith('three/addons/')||m[1].startsWith('./')||m[1].startsWith('../')||['../../weather.js','../../qagate.js'].includes(m[1]),m[1]);}}
 const re=/gfx[/]weather|weather[/](wetness|puddles|ssr_lite|fog2|lightning|weather_data|index)/,hits=[];
 (function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=new URL(e.name+(e.isDirectory()?'/':''),d);if(e.isDirectory()){if(!p.pathname.endsWith('/js/gfx/weather/'))walk(p);}else if(re.test(fs.readFileSync(p,'utf8')))hits.push(p.pathname);}})(new URL('../js/',import.meta.url));
 assert.deepEqual(hits.filter(p=>!['js/daynight.js','js/weatherfx.js','js/gfx/index.js','js/gfx/xb4_install.js','js/weather_audio/thunder_cues.js','js/audio/weather_sfx.js'].some(f=>p===new URL('../'+f,import.meta.url).pathname)),[]);
});
test('XB4d puddle chunks use live uniforms, only XB3 slots and a decreasing edge threshold',()=>{
 const wet=createWetState(),p=createPuddles({profile:'T3',wet});assert.equal(typeof RIPPLES_GLSL,'string');assert.ok(p.maskTexture.isDataArrayTexture);assert.deepEqual(p.xb3Chunks.map(c=>c.slot),['frag_pars','light_end']);assert.ok(p.xb3Chunks[0].code.includes('uniform'));assert.doesNotMatch(p.xb3Chunks[1].code,/\buniform\b/);for(const c of p.xb3Chunks)for(const [k,v]of Object.entries(c.uniforms))assert.equal(v,p.uniforms[k]);
 for(let m=0;m<=1;m+=.01){let prev=0;for(let f=0;f<=1.001;f+=.05){const next=puddleWeight(m,f);assert.ok(next+1e-9>=prev);prev=next;}}assert.equal(puddleWeight(1,0),0);assert.equal(puddleWeight(1,1,0),0);p.dispose();
});
test('XB4d lamp streaks point from lamp toward viewer, have 3–8m length and .3m width',()=>{
 const a=lampStreakGeometry({x:3,z:4,seed:99},{x:3,z:14});assert.ok(a.length>=3&&a.length<=8);assert.equal(a.width,.3);assert.deepEqual(a.axis,[0,1]);assert.equal(maskClassFor('ground.paver_concrete'),1);assert.equal(maskClassFor('ground.asphalt_old'),0);assert.equal(maskClassFor('ground.soil'),0);assert.equal(maskClassFor('roof.flat_waterproof'),2);
 let queries=0;const p=createPuddles({profile:'T1',wet:createWetState(),lampIndex:{nearest(x,z,n,out){queries++;out.push({x:3,y:8,z:4,seed:99,color:[1,1,1]});return out;}}}),c=new PerspectiveCamera();p.update({camera:c});p.update({camera:c});assert.equal(queries,1);c.position.x=4.01;p.update({camera:c});assert.equal(queries,2);p.dispose();
});
test('XB4d published masks use the XB3 maskArray route and retain library ownership',async()=>{
 const ids=['road','paver','scatter'].map(n=>'XD6/puddle_mask_'+n),texture=new DataArrayTexture(new Uint8Array(12),1,1,3);let disposed=0,released=0,acquired;
 texture.addEventListener('dispose',()=>disposed++);const library={async acquire(rows){acquired=rows;return {slots:rows.map((uid,i)=>({uid,poolKey:'mask:1x1',layer:2-i}))};},maskArray:()=>[{poolKey:'mask:1x1',texture}],release(){released++;}};
 const p=createPuddles({profile:'T3',wet:createWetState(),library,texManifest:{rows:ids.map(uid=>({uid,maps:{mask:{full:uid+'.ktx2'}}})),files:ids.map(uid=>({path:uid+'.ktx2'}))}});await p.ready;assert.deepEqual(acquired,ids);assert.equal(p.maskTexture,texture);assert.equal(p.info().fallback,false);p.dispose();assert.equal(released,1);assert.equal(disposed,0);texture.dispose();
});
test('XB4d T1 patch checks whole include lines once, is idempotent and preserves uniforms by reference',()=>{
 const f=createFog2Pass({profile:'T1'}),p=f.riverFogVertexPatch,key=p.cacheKey;
 for(const [id,C]of [['lambert',MeshLambertMaterial],['phong',MeshPhongMaterial],['standard',MeshStandardMaterial],['physical',MeshPhysicalMaterial]]){
  const m=new C();assert.ok(p.appliesTo(m));const shader={vertexShader:ShaderLib[id].vertexShader,fragmentShader:ShaderLib[id].fragmentShader,uniforms:{}};p.transform(shader);const v=shader.vertexShader,s=shader.fragmentShader;p.transform(shader);assert.equal(shader.vertexShader,v);assert.equal(shader.fragmentShader,s);for(const [k,value]of Object.entries(p.uniforms))assert.equal(shader.uniforms[k],value);
  assert.throws(()=>p.transform({vertexShader:ShaderLib[id].vertexShader.replace('#include <fog_vertex>',''),fragmentShader:ShaderLib[id].fragmentShader,uniforms:{}}),/xb4d: missing <fog_vertex>/);
  assert.throws(()=>p.transform({vertexShader:ShaderLib[id].vertexShader+'\n#include <common>\n',fragmentShader:ShaderLib[id].fragmentShader,uniforms:{}}),/xb4d: missing <common>/);m.dispose();
  const cloned={vertexShader:v,fragmentShader:s,uniforms:{}};p.transform(cloned);for(const [k,value]of Object.entries(p.uniforms))assert.equal(cloned.uniforms[k],value);
 }assert.equal(p.appliesTo(new MeshBasicMaterial()),false);f.update({hours:6,sunEl:1,weather:{state:'fog'}});assert.equal(p.cacheKey,key);f.dispose();
});
test('XB4d SSR profile gates, border fade and disabled no-op capture',()=>{
 for(const profile of ['T3','T2','T2M','T1','T0']){const s=createSsrLite({profile});assert.equal(s.enabled,['T3','T2'].includes(profile));assert.equal(s.info().steps,profile==='T3'?16:profile==='T2'?8:0);if(!s.enabled)s.capture(null,null,null);s.dispose();}
 for(const x of [0,.04,.08,.92,.96,1])assert.equal(edgeFade([x,.5]),0);assert.equal(edgeFade([.5,.5]),1);
});
test('XB4d SSR captures colour and linear depth in one draw, preserves targets and dynres rectangles',()=>{
 let target=null,draws=0;const renderer={getDrawingBufferSize:v=>v.set(512,512),getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},render(){draws++;}};
 const old={sentinel:1};target=old;const camera=new PerspectiveCamera(60,1,.1,1000);camera.position.set(1,2,3);camera.updateMatrixWorld();
 const color={image:{width:512,height:512}},depth={};const s=createSsrLite({renderer,profile:'T3'});s.capture(color,depth,camera,[.75,.5]);assert.equal(draws,1);assert.equal(target,old);assert.equal(s.historyTarget.textures.length,2);assert.equal(s.historyTarget.viewport.z,384);assert.equal(s.historyTarget.viewport.w,256);assert.equal(s.uniforms.gfx4d_historyScale.value.x,.75);assert.equal(s.uniforms.gfx4d_historyScale.value.y,.5);assert.equal(s.uniforms.gfx4d_historyColor.value,s.historyTexture);assert.equal(s.material.uniforms.gfx4d_sceneDepth.value,depth);assert.equal(s.uniforms.gfx4d_prevView.value.elements[12],camera.matrixWorldInverse.elements[12]);
 const history=s.historyTexture;s.capture(color,depth,camera,[.5,.5]);assert.equal(s.historyTexture,history);assert.equal(draws,2);s.dispose();assert.equal(s.uniforms.gfx4d_historyValid.value,0);
 const loc=globalThis.location,oldSearch=loc.search,oldHost=loc.hostname;try{loc.search='?ssr=on';loc.hostname='localhost';const q=createSsrLite({renderer,profile:'T2M'});assert.equal(q.enabled,true);assert.equal(q.info().steps,4);q.capture(color,depth,camera,[1,1]);assert.equal(q.historyTarget.width,256);q.dispose();loc.hostname='public.invalid';const off=createSsrLite({renderer,profile:'T2M'});assert.equal(off.enabled,false);off.dispose();}finally{loc.search=oldSearch;loc.hostname=oldHost;}
});
test('XB4d installer registers chunks before warming, preserves diagnostics and disposes owned effects',()=>{
 const sentinel={keep:1},old=globalThis.window;globalThis.window={__hp:{gfx:sentinel}};let entries=[];try{const fx=installWeather2({profile:'T1',library:{registerChunk(slot,entry){entries.push([slot,entry]);}}});assert.equal(entries.length,2);assert.equal(globalThis.window.__hp.gfx,sentinel);assert.equal(sentinel.keep,1);assert.ok(sentinel.weather);fx.update({dt:.1,realDt:.1,hours:6,sunEl:1,rising:true,night:0,weather:{state:'clear',wetness:.2,precipitation:0,season:'spring'}});assert.equal(fx.wet.wetness,.2);assert.equal(fx.patches.length,1);fx.dispose();assert.equal(sentinel.weather,undefined);assert.equal(sentinel.keep,1);}finally{globalThis.window=old;}
});
test('XB4d T1 fog samples the same live light-grid colour at river mid-height',()=>{
 const shared={gfx4c_static:{value:null},gfx4c_night:{value:1}},fog=createFog2Pass({profile:'T1',lightGrid:{uniforms:shared}}),patch=fog.riverFogVertexPatch;
 const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};patch.transform(shader);
 assert.equal(shader.uniforms.gfx4c_static,shared.gfx4c_static);assert.equal(shader.uniforms.gfx4c_night,shared.gfx4c_night);assert.match(shader.vertexShader,/gfx4d_vertexFogColor=mix\(gfx4d_vertexFogColor,gfx4d_lamp,gfx4d_fogNight\)/);assert.match(shader.vertexShader,/gfx4d_waterLevelAt\(gfx4d_world\.xz\)\+gfx4d_coreTop\*0\.5/);fog.dispose();
});
