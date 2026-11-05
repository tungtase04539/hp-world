import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { identityGrade, blendGrades, applyWeatherGrade, gradeColor, bakeLut, createLutDriver, selectKeys } from '../js/gfx/lut.js';
import { LUT_DATA } from '../js/gfx/lut_data.js';
import { envSkip } from './helpers/env_gate.mjs';

const close=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
test('LUT identity over every voxel; blend endpoints and weather arithmetic', () => {
  const a=identityGrade(),b={...a,contrast:1.2,temp:10};
  assert.deepEqual(blendGrades(a,b,0),a);assert.deepEqual(blendGrades(a,b,1),b);
  assert.deepEqual(applyWeatherGrade(b,{contrast:.9,sat:.8,temp:-4,tint:2,lift:.01,evBias:-.2}),{...b,contrast:1.08,sat:.8,temp:6,tint:2,lift:.01,evBias:-.2});
  const lut=bakeLut(a);let worst=0;
  for(let z=0;z<32;z++)for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const o=((z*32+y)*32+x)*4;
    [x,y,z].forEach((v,k)=>{worst=Math.max(worst,Math.abs(lut[o+k]/255-v/31));});assert.equal(lut[o+3],255);
  }
  assert.ok(worst<=1/255);
  const driver=createLutDriver({identity:true});assert.equal(driver.provisional,false);assert.deepEqual(driver.gaps,[]);driver.dispose();
});
test('LUT seven recipe steps on hand-calculated linear/sRGB values', () => {
  const I=identityGrade(),linear=.18,srgb=1.055*Math.pow(linear,1/2.4)-.055;
  // 6500 K and tint=0 give unit ratios. 2^1 doubles 0.18 to 0.36.
  close(gradeColor([srgb,srgb,srgb],{...I,evBias:1})[0],1.055*Math.pow(.36,1/2.4)-.055);
  // Lift .1: .18 + .1*(1-.18) = .262; contrast around .18 leaves .18 fixed.
  close(gradeColor([srgb,srgb,srgb],{...I,lift:.1})[0],1.055*Math.pow(.262,1/2.4)-.055);
  close(gradeColor([srgb,srgb,srgb],{...I,contrast:2})[0],srgb);
  // Away from the pivot: .18*(.36/.18)^2 = .72 in linear light.
  const twicePivot=1.055*Math.pow(.36,1/2.4)-.055;
  close(gradeColor([twicePivot,twicePivot,twicePivot],{...I,contrast:2})[0],1.055*Math.pow(.72,1/2.4)-.055);
  // Blackbody-neutral tint=10 multiplies G by .9; linear .18 -> .162.
  close(gradeColor([srgb,srgb,srgb],{...I,tint:10})[1],1.055*Math.pow(.162,1/2.4)-.055);
  // Pure red, saturation zero -> Rec.709 .2126 on all channels.
  const gray=gradeColor([1,0,0],{...I,sat:0});gray.forEach(x=>close(x,1.055*Math.pow(.2126,1/2.4)-.055));
  // Both split multipliers=.5, amount=.5 -> .75 regardless of smoothstep weight.
  close(gradeColor([srgb,srgb,srgb],{...I,splitShadow:[.5,.5,.5],splitHigh:[.5,.5,.5],splitAmt:.5})[0],1.055*Math.pow(.135,1/2.4)-.055);
  // Luma=.25 gives u=(.25-.1)/.6=.25 and smoothstep=3u²-2u³=.15625.
  // R multiplier=1+(.5+.6*.15625-1)*.4=.8375; G/B=.8775/.9175.
  const quarter=1.055*Math.pow(.25,1/2.4)-.055;
  const split=gradeColor([quarter,quarter,quarter],{...I,splitShadow:[.5,.6,.7],splitHigh:[1.1,1.2,1.3],splitAmt:.4});
  [.209375,.219375,.229375].forEach((value,i)=>close(split[i],1.055*Math.pow(value,1/2.4)-.055));
  close(gradeColor([1,1,1],{...I,evBias:8})[0],1);
});
test('LUT key indexing includes elevation branches, noon, pre-dawn and wrapped night', () => {
  const noon=selectKeys(LUT_DATA,{hours:12,sunEl:64.6425});assert.ok([noon.a.id,noon.b.id].includes('K05'));
  const night=selectKeys(LUT_DATA,{hours:21,sunEl:-46});assert.equal(night.a.id,'K12');close(night.t,0);
  const dawn=selectKeys(LUT_DATA,{hours:5,sunEl:-7});assert.equal(dawn.a.id,'K00');assert.equal(dawn.b.id,'K01');close(dawn.t,.5);
  const dark=selectKeys(LUT_DATA,{hours:4,sunEl:-25});assert.equal(dark.a.id,'K00');assert.equal(dark.b.id,'K00');
  const am=selectKeys(LUT_DATA,{hours:7,sunEl:16});assert.equal(am.a.id,'K02');
  const pm=selectKeys(LUT_DATA,{hours:17,sunEl:4});assert.equal(pm.a.id,'K07');
});
test('one-tap baker yields after at most four z-layers and swaps completed back texture only', () => {
  let at=0;const d=createLutDriver({data:LUT_DATA,taps:1,now:()=>at});
  const original=d.textures.a;
  d.update({hours:12,sunEl:64.6425,weather:'clear',gameDtHours:1});
  let n=0;while(d.pending&&n++<128){at+=1;const s=d.slice();assert.ok(s.layers<=4);if(d.pending)assert.equal(d.textures.a,original);}
  assert.equal(d.pending,false);assert.notEqual(d.textures.a,original);
  const complete=d.textures.a;d.update({hours:12.00001,sunEl:64,weather:'clear',gameDtHours:0});assert.equal(d.pending,false);assert.equal(d.textures.a,complete);
  d.dispose();
});
test('weather changes crossfade wet-to-wet over two seconds without an initial colour jump', async () => {
  for(const taps of [1,3]) {
    let at=0;const d=createLutDriver({data:LUT_DATA,taps,now:()=>at});
    const refresh=async(weather,time)=>{at=time;d.update({hours:12,sunEl:64.6425,weather,weatherIntensity:1,gameDtHours:2/3600});await d.flush();};
    await refresh('showers',0);await refresh('showers',2000);
    const wet=d.textures.weather.image.data.slice();
    await refresh('fog',2000);assert.equal(Buffer.compare(d.textures.weather.image.data,wet),0);
    await refresh('fog',3000);const middle=d.textures.weather.image.data.slice();
    await refresh('fog',4000);const end=d.textures.weather.image.data;
    assert.notEqual(Buffer.compare(middle,wet),0);assert.notEqual(Buffer.compare(middle,end),0);
    const pair=selectKeys(LUT_DATA,{hours:12,sunEl:64.6425});
    assert.equal(Buffer.compare(end,bakeLut(applyWeatherGrade(blendGrades(pair.a.grade,pair.b.grade,pair.t),LUT_DATA.weather.fog.grade))),0);
    d.dispose();
  }
});
test('generated LUT subset reproduces the committed module from the attached data', t => {
  const input='/work/attach/X0d-in/xd6_look.json';
  const skip=envSkip('X0d LUT regeneration',{missing:existsSync(input)?[]:[input],owner:'X0d',hint:'Supply the XD6 attachment used by build_luts.mjs'});
  if(skip){t.skip(skip);return;}
  const dir=mkdtempSync(join(tmpdir(),'x0d-lut-'));
  try{const out=join(dir,'lut.js');execFileSync(process.execPath,['tools/gfx/build_luts.mjs','--in',input,'--out',out]);assert.equal(readFileSync(out,'utf8'),readFileSync('js/gfx/lut_data.js','utf8'));}finally{rmSync(dir,{recursive:true,force:true});}
});
