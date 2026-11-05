import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { bakeLut, identityGrade, blendGrades, weatherGrade, gradeLinear, selectKeys, createLutDriver, createLutBake } from '../js/gfx/lut.js';
import { LUT_DATA } from '../js/gfx/lut_data.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('X0d identity LUT is identity to one byte',()=>{
 const n=32,b=bakeLut(identityGrade(),n);for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=4*(x+n*(y+n*z));for(const [c,v] of [x,y,z].entries())assert.ok(Math.abs(b[i+c]/255-v/(n-1))<=1/255);assert.equal(b[i+3],255);}
});
test('X0d recipe arithmetic: exposure, tint, lift, log contrast, Rec709 and split',()=>{
 // .18 * 2^1 = .36; .2 + .1*(1-.2) = .28; .18*(.36/.18)^2 = .72.
 near(gradeLinear([.18,.18,.18],{evBias:1})[0],.36);
 near(gradeLinear([.2,.2,.2],{tint:10})[1],.18);
 near(gradeLinear([.2,.2,.2],{lift:.1})[0],.28);
 near(gradeLinear([.36,.36,.36],{contrast:2})[0],.72);
 // Rec709([1,0,0])=.2126; saturation zero makes all channels equal.
 for(const c of gradeLinear([1,0,0],{sat:0}))near(c,.2126);
 // luma .4 lies at the smoothstep midpoint: mix(.8,1.2,.5)=1.
 for(const c of gradeLinear([.4,.4,.4],{splitShadow:[.8,.8,.8],splitHigh:[1.2,1.2,1.2],splitAmt:.5}))near(c,.4);
 assert.deepEqual(gradeLinear([.2,.3,.4],{temp:0}),[.2,.3,.4]);
 assert.ok(gradeLinear([.2,.2,.2],{temp:20})[0]>.2);
});
test('X0d weather multiplies contrast/sat and adds remaining deltas',()=>{
 const a={...identityGrade(),contrast:1.1,sat:.9,temp:2,lift:.01}, w=weatherGrade(a,{contrast:.9,sat:.8,temp:-6,lift:.02,evBias:-.2});
 near(w.contrast,.99);near(w.sat,.72);near(w.temp,-4);near(w.lift,.03);near(w.evBias,-.2);
 const b={...identityGrade(),temp:10};assert.deepEqual(blendGrades(a,b,0),a);assert.deepEqual(blendGrades(a,b,1),b);
});
test('X0d solar and night indexing selects noon K05 and 21:00 K12',()=>{
 const noon=selectKeys(LUT_DATA,{hours:12,sunEl:64.6425});assert.equal(noon.a.id,'K05');
 const night=selectKeys(LUT_DATA,{hours:21,sunEl:-60});assert.equal(night.a.id,'K12');assert.equal(night.t,0);
 const dawn=selectKeys(LUT_DATA,{hours:5.4,sunEl:-7});assert.equal(dawn.a.id,'K00');assert.equal(dawn.b.id,'K01');near(dawn.t,.5);
});
test('X0d one-tap baking slices at most four layers and uses a back texture',()=>{
 let now=0;const task=createLutBake(identityGrade(),32,{now:()=>{now+=.00001;return now;}});while(!task.done){const start=task.z;task.slice();assert.ok(task.z-start<=4);}
 assert.equal(task.data.length,32**3*4);
 const d=createLutDriver({data:LUT_DATA,taps:1,now:()=>now,schedule:()=>{}});const old=d.textures[0];
 d.update({hours:12,sunEl:64.6425,weather:'clear',weatherIntensity:0,gameDtHours:2/3600});
 while(d.pending)d.slice();assert.notEqual(d.textures[0],old);d.dispose();
});
test('X0d generated LUT recipe data reproduces the committed module',t=>{
 const input='/work/attach/X0d-in/xd6_look.json';if(!existsSync(input)){t.skip('XD6 attachment is required for reproducibility');return;}
 const dir=mkdtempSync(tmpdir()+'/x0d-lut-');try{const out=dir+'/lut_data.js';execFileSync(process.execPath,['tools/gfx/build_luts.mjs','--in',input,'--out',out]);assert.equal(readFileSync(out,'utf8'),readFileSync('js/gfx/lut_data.js','utf8'));}finally{rmSync(dir,{recursive:true,force:true});}
});
test('X0d three taps fade weather over two seconds without rebaking time keys',()=>{
 let at=0;const d=createLutDriver({data:LUT_DATA,taps:3,now:()=>at,schedule:()=>{}}),update=(weather)=>d.update({hours:12,sunEl:64.6425,weather,gameDtHours:0});
 const flush=()=>{while(d.pending)d.slice();};
 update('clear');update('showers');flush();assert.equal(d.weatherWeight,0);
 const bakes=d.stats.bakes;at=1000;update('showers');flush();assert.equal(d.weatherWeight,.5);
 at=2000;update('showers');flush();assert.equal(d.weatherWeight,1);assert.equal(d.stats.bakes,bakes);
 const previous=d.textures[2].image.data.slice();update('fog');flush();assert.deepEqual(d.textures[2].image.data,previous);
 at=4000;update('fog');flush();assert.notDeepEqual(d.textures[2].image.data,previous);d.dispose();
});
