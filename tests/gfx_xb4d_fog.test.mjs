import test from 'node:test';
import assert from 'node:assert/strict';
import { seasonAt } from '../js/weather.js';
import { DataTexture } from 'three';
import { riverFogAmount, fogDensity, fogIntegral, inlandFalloff, createFog2Pass, extendShoreDistance } from '../js/gfx/weather/fog2.js';

const close=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<=e,`${a} != ${b}`);
test('XB4d river fog clock and seasonal/weather gates on three calendar dates',()=>{
 for(const [date,gate]of [['2026-02-15',1],['2026-06-21',.35],['2026-10-15',.7]]){
  const season=seasonAt(Date.parse(date+'T05:00:00Z'));
  const amount=(hours,sunEl,state='clear',extra={})=>riverFogAmount({hours,sunEl,rising:hours<12,season,state,humidity:.9,minutesSinceRainEnd:Infinity,...extra});
  close(amount(3,-20),0);close(amount(3.5,-15),0);close(amount(5,-6),.8*gate);close(amount(6.5,8),gate);close(amount(9.5,25),0);close(amount(12,70),0);
  close(amount(6.5,8,'overcast'),.6*gate);close(amount(6.5,8,'cold'),.8*gate);close(amount(6.5,8,'showers'),.2*gate);
  close(amount(18,-2,'clear',{minutesSinceRainEnd:15}),.35*gate);close(amount(18,-2,'clear',{minutesSinceRainEnd:61}),0);close(amount(18,-2,'clear',{minutesSinceRainEnd:15,humidity:.8}),0);
  close(amount(12,70,'fog'),1);close(amount(23,-30,'fog'),1);
 }
});
test('XB4d analytic height integral agrees with independent midpoint quadrature within 1%',()=>{
 for(const core of [.035,.06])for(const top of [4,9])for(const [a,b,d]of [[0,0,100],[0,15,150],[15,0,150],[-2,14,80],[1,3,70],[20,30,200],[1.6,11,12]]){
  const n=20000;let sum=0;for(let i=0;i<n;i++)sum+=fogDensity(a+(b-a)*(i+.5)/n,{core,coreTop:top,fadeTop:11});const numeric=sum*d/n,analytic=fogIntegral(a,b,d,{core,coreTop:top,fadeTop:11});
  assert.ok(Math.abs(analytic-numeric)<=Math.max(.00001,numeric*.01),JSON.stringify({a,b,core,top,numeric,analytic}));
 }
});
test('XB4d inland attenuation is half at 25m, zero at 70m or 160m and lakes halve it',()=>{
 close(inlandFalloff(-8),1);close(inlandFalloff(0),1);close(inlandFalloff(25),.5);close(inlandFalloff(70),0);close(inlandFalloff(160,{state:'fog'}),0);assert.ok(inlandFalloff(70,{state:'fog'})>0);close(inlandFalloff(25,{lake:true}),.25);
 let last=1;for(let d=0;d<=180;d++){const v=inlandFalloff(d);assert.ok(v<=last);last=v;}
});
test('XB4d fog profile selection and explicit composer depth/camera binding',()=>{
 for(const profile of ['T3','T2','T2M','T1','T0']){const f=createFog2Pass({profile});if(profile==='T0'){assert.equal(f,null);continue;}if(profile==='T1')assert.ok(f.riverFogVertexPatch);else{assert.ok(f.isPass);assert.ok(f.needsSwap);assert.equal(typeof f.setSceneInputs,'function');}f.dispose();}
});
test('XB4d shore distance extends the saturated 40m input band for the 70m and 160m gates',()=>{
 const n=512,data=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const sd=((x+.5)/n-.5)*4096;data.set([Math.max(0,Math.min(255,Math.round(128-sd*127/40))),y<n/2?255:0,0,255],(y*n+x)*4);}
 const source=new DataTexture(data,n,n),extended=extendShoreDistance(source);assert.notEqual(extended,source);
 for(const x of [260,264,270,280]){const i=(256*n+x)*4,sd=(extended.image.data[i]*256+extended.image.data[i+2])/8-4096;assert.ok(Math.abs(sd-((x+.5)/n-.5)*4096)<.2);assert.equal(extended.image.data[i+1],0);}assert.equal(extended.image.data[(100*n+270)*4+1],255);assert.equal(data[(256*n+270)*4],0);
 const f=createFog2Pass({profile:'T3'});f.update({hours:12,sunEl:60,weather:{state:'fog'}});assert.equal(f.uniforms.gfx4d_coreTop.value,4);assert.equal(f.uniforms.gfx4d_fogAmount.value,1);f.dispose();extended.dispose();source.dispose();
});
test('XB4d fog drift follows XD6 seasonal from-bearings and accepts an explicit world wind',()=>{
 const q=Math.SQRT1_2;
 for(const [season,state,x,z]of [['winter','clear',-q,q],['summer','clear',-q,-q],['spring','clear',-1,0],['summer','cold',-q,q]]){
  const fog=createFog2Pass({profile:'T1'});fog.update({realDt:1,weather:{season,state,wind:0}});const drift=fog.uniforms.gfx4d_fogDrift.value;close(drift.x,x*.2);close(drift.y,z*.2);close(drift.z,.02);fog.dispose();
 }
 const fog=createFog2Pass({profile:'T1'});fog.update({realDt:1,weather:{season:'winter',wind:1,windVector:{x:0,z:2}}});close(fog.uniforms.gfx4d_fogDrift.value.x,0);close(fog.uniforms.gfx4d_fogDrift.value.y,.6);fog.dispose();
});
