import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createLightning, lightningSchedule, luminanceProxy, thunderDelayS } from '../js/gfx/weather/lightning.js';

test('XB4d lightning schedules are shared by revision/seed and satisfy XD6 pulse and placement ranges',()=>{
 const schedule=lightningSchedule({revision:37,seed:19,durationS:600});assert.deepEqual(schedule,lightningSchedule({revision:37,seed:19,durationS:600}));assert.notDeepEqual(schedule,lightningSchedule({revision:38,seed:19,durationS:600}));
 let last=0;for(const s of schedule){assert.ok(s.timeS-last>=20&&s.timeS-last<=60);last=s.timeS;assert.ok(s.pulses.length>=2&&s.pulses.length<=4);for(const [i,p]of s.pulses.entries()){assert.ok(p.durationS>=.04&&p.durationS<=.09);if(i)assert.ok(p.gapS>=.05&&p.gapS<=.16);}assert.ok(s.durationS>=.2&&s.durationS<=.65);assert.ok(s.distanceM>=1500&&s.distanceM<=6000);assert.ok(s.heightM>=900&&s.heightM<=1500);}
 assert.equal(thunderDelayS(343),1);assert.equal(thunderDelayS(0),0);
});
test('XB4d ten-minute 60Hz storm obeys rolling 3 flashes/second and .6 luminance step on every profile',t=>{
 const summary=[],trace=[];
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const fx=createLightning({profile,seed:19,reducedFlash:false});const weather={state:'thunderstorm',precipitation:1,revision:37,transitionStart:0};let prev=0,maxJump=0,maxFlashes=0,lastPulse='',starts=[],visible=0,peak=0;
  for(let i=0;i<36000;i++){const s=i/60,result=fx.update({nowMs:s*1000,realDt:1/60,night:1,weather}),l=luminanceProxy({...result,night:1});maxJump=Math.max(maxJump,Math.abs(l-prev));prev=l;peak=Math.max(peak,result.flash);visible+=+result.boltVisible;
   if(result.pulseId!=null&&result.pulseId!==lastPulse){starts.push(s);lastPulse=result.pulseId;}starts=starts.filter(v=>v>s-1);maxFlashes=Math.max(maxFlashes,starts.length);if(profile==='T3')trace.push([s,result.flash,result.skyAdd,result.hemiMul,result.boltVisible,result.pulseId]);
  }
  assert.ok(maxFlashes<=3);assert.ok(maxJump<=.60000001);assert.ok(peak>0);if(['T1','T0'].includes(profile))assert.equal(visible,0);else assert.ok(visible>0);summary.push({profile,maxJump,maxFlashes,visibleFrames:visible,peak});fx.dispose();
 }
 if(process.env.XB4D_EVIDENCE){fs.mkdirSync(process.env.XB4D_EVIDENCE,{recursive:true});fs.writeFileSync(process.env.XB4D_EVIDENCE+'/lightning_trace.json.gz',gzipSync(JSON.stringify(trace)));fs.writeFileSync(process.env.XB4D_EVIDENCE+'/lightning_simulation.json',JSON.stringify(summary,null,2)+'\n');}
 t.diagnostic(JSON.stringify(summary));
});
test('XB4d reduced mode is a single soft 400ms glow; precipitation is intensity; preference access is guarded',()=>{
 const a=createLightning({profile:'T3',seed:4,reducedFlash:true}),schedule=lightningSchedule({seed:4,revision:3,durationS:100}),strike=schedule[0];const w={state:'thunderstorm',revision:3,precipitation:1,transitionStart:0};let positive=0,turns=0,last=0,sign=0;
 for(let i=-1;i<=30;i++){const r=a.update({nowMs:(strike.timeS+i/60)*1000,weather:w,night:1});assert.equal(r.boltVisible,false);if(r.flash>0)positive++;const next=Math.sign(r.flash-last);if(next&&sign&&next!==sign)turns++;if(next)sign=next;last=r.flash;}
 assert.ok(positive>=22&&positive<=25);assert.equal(turns,1);
 assert.equal(a.update({nowMs:(strike.timeS+.1)*1000,weather:{...w,precipitation:.59},night:1}).flash,0);assert.equal(a.update({nowMs:(strike.timeS+.1)*1000,weather:{...w,state:'showers'},night:1}).flash,0);a.dispose();
 const old=globalThis.matchMedia;try{globalThis.matchMedia=()=>({matches:true});const b=createLightning({profile:'T0'});assert.equal(b.info().reducedFlash,true);b.dispose();globalThis.matchMedia=()=>{throw Error('blocked');};const c=createLightning({profile:'T0'});assert.equal(c.info().reducedFlash,false);c.dispose();}finally{if(old)globalThis.matchMedia=old;else delete globalThis.matchMedia;}
});
test('XB4d reduced glow ends at 400ms on day/night and sparse frames without exceeding a jump budget',()=>{
 const strike=lightningSchedule({seed:4,revision:3,durationS:100})[0],weather={state:'thunderstorm',revision:3,precipitation:1,transitionStart:0};
 for(const night of [0,.5,1])for(const hz of [10,30,60]){const fx=createLightning({profile:'T3',seed:4,reducedFlash:true});let last=0;for(let i=-1;i<=Math.ceil(hz*.6);i++){const dt=i/hz,r=fx.update({nowMs:(strike.timeS+dt)*1000,night,weather}),p=luminanceProxy({...r,night});assert.ok(Math.abs(p-last)<=.60000001);if(dt>=.4+1e-8)assert.equal(r.flash,0);last=p;}fx.dispose();}
});
test('XB4d safety envelope survives backward clock/revision changes and parented cameras',()=>{
 const fx=createLightning({profile:'T3',seed:4,reducedFlash:false}),strike=lightningSchedule({seed:4,revision:3,durationS:100})[0],weather={state:'thunderstorm',revision:3,precipitation:1,transitionStart:0},camera={getWorldPosition(v){return v.set(100,5,200);}};let last=0;
 for(let i=0;i<5;i++){const result=fx.update({nowMs:(strike.timeS+i/60)*1000,weather,night:1,camera}),p=luminanceProxy({...result,night:1});assert.ok(Math.abs(p-last)<=.60000001);last=p;}
 const center=fx.uniforms.gfx4d_boltCenter.value;assert.ok(Math.abs(Math.hypot(center.x-100,center.z-200)-strike.distanceM)<1e-6);assert.equal(center.y-5,strike.heightM*(strike.intraCloud?1:.5));
 for(const next of [{nowMs:0,weather},{nowMs:1000,weather:{...weather,state:'clear',revision:4}},{nowMs:1100,weather:{...weather,state:'clear',revision:4}}]){const result=fx.update({...next,night:1}),p=luminanceProxy({...result,night:1});assert.ok(Math.abs(p-last)<=.60000001);last=p;}fx.dispose();
});
test('XB4d luminance proxy bounds a viewport entirely inside the 40 degree sky flash',()=>{
 assert.equal(luminanceProxy({hemiMul:1,skyAdd:1,night:1}),1);assert.equal(luminanceProxy({hemiMul:6,skyAdd:6,night:0}),11);
 for(const night of [0,.5,1]){const fx=createLightning({profile:'T0',seed:19,reducedFlash:false}),weather={state:'thunderstorm',precipitation:1,revision:37,transitionStart:0};let prev=0;for(let i=0;i<36000;i++){const r=fx.update({nowMs:i/60*1000,weather,night}),p=luminanceProxy({...r,night});assert.ok(Math.abs(p-prev)<=.60000001);prev=p;}fx.dispose();}
});
