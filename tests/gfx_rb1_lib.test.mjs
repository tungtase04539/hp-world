await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {registerHooks} from 'node:module';

const {BUDGET,PROFILES,SHARES}=await import('../js/gfx/budget.js');
const policy=await import('../js/horizon_policy.js');
const {worstNeedCells,discCells}=await import('../tools/gfx/ring_regions.mjs');
const {LM}=await import('../js/mapdata.js');
const {groundHeightNoDeck}=await import('../js/terrain.js');
const manifest=JSON.parse(fs.readFileSync(new URL('../content/horizon/manifest.json',import.meta.url)));
const c8=JSON.parse(fs.readFileSync(new URL('../tools/qa/gfx/golden_scenes.json',import.meta.url))).scenes.find(s=>s.id==='C8').cameras.high;
const cx=LM[c8.lm][0]+c8.dx,cz=LM[c8.lm][1]+c8.dz;
const poses=[{id:'C8',x:cx,z:cz,y:groundHeightNoDeck(cx,cz)+c8.eyeAboveGround},
  ...Array.from({length:4},(_,i)=>{const x=1700*Math.sin(i*Math.PI/2),z=1700*Math.cos(i*Math.PI/2);return {id:`compass_${i}`,x,z,y:groundHeightNoDeck(x,z)+24};}),
  {id:'aerial',x:0,z:0,y:4200}];
const tiers={T3:3,T2:2,T2M:1,T1:1,T0:0};
const load=()=>import('../tools/gfx/rb1_lib.mjs');
function choice(){return {schema:'hp.gfx.ring-choice/1',option:'O0',decidedBy:'claude',profiles:Object.fromEntries(PROFILES.map(p=>[p,{on:false,ringLod1RadiusM:null,hlod:null,cards:'whole',streamSlices:1,shares:null,ringMemMiB:null}]))};}

test('RB1 replica equals horizonResidentTiles',async()=>{
  const lib=await import('../tools/gfx/rb1_lib.mjs').catch(e=>e.code==='ERR_MODULE_NOT_FOUND'?{}:Promise.reject(e));
  assert.equal(typeof lib.hlodSelect,'function','RB1 hlodSelect missing');
  for(const p of PROFILES)for(const pose of poses){
    const tier=tiers[p],expected=policy.horizonResidentTiles(manifest.tiles,pose.x,pose.z,pose.y,tier);
    const actual=lib.hlodSelect(manifest.tiles,pose.x,pose.z,pose.y,tier,{
      maxRadiusM:policy.horizonBudget(tier).radius,rings:policy.horizonRingCount(tier),bounds:policy.HORIZON_RING_BOUNDS});
    assert.deepEqual(actual.map(t=>t.key).sort(),expected.map(t=>t.key).sort(),`${p}/${pose.id}`);
    assert.deepEqual(actual,expected,`${p}/${pose.id} metadata and ordering`);
    assert.deepEqual(lib.hlodSelect(manifest.tiles,pose.x,pose.z,pose.y,tier),expected);
  }
});

test('RB1 ring choice accepts two explicit choices without mutating them',async()=>{
  const {validateRingChoice}=await load();const a=choice(),b=choice();
  b.option='O1+O2+O3';b.decidedBy='owner';
  for(const p of PROFILES)Object.assign(b.profiles[p],{on:true,ringLod1RadiusM:Math.floor(BUDGET[p].kitLodRadiusM[1]/20)*10,
    hlod:{maxRadiusM:10000,rings:4,simplifyRings:[1,2,3]},cards:'window',streamSlices:8,
    shares:{callsTotal:{...SHARES[p==='T0'?'T1':p].callsTotal},trisTotal:{...SHARES[p==='T0'?'T1':p].trisTotal}},ringMemMiB:42});
  for(const c of [a,b]){const before=structuredClone(c);assert.deepEqual(validateRingChoice(c),{ok:true,errors:[]});assert.deepEqual(c,before);}
});

test('RB1 ring choice rejects eight broken choices and nested unknown fields',async()=>{
  const {validateRingChoice}=await load();
  const mutations=[
    c=>{c.profiles.T3.shares={callsTotal:{...SHARES.T3.callsTotal,kits:.5},trisTotal:{...SHARES.T3.trisTotal}};},
    c=>{c.profiles.T3.ringLod1RadiusM=460;},c=>{delete c.profiles.T0;},
    c=>{c.budgetTotals={callsTotal:999};},c=>{c.profiles.T1.streamSlices=3;},
    c=>{c.profiles.T2.hlod={maxRadiusM:10001,rings:4,simplifyRings:[1]};},
    c=>{c.profiles.T0.shares={callsTotal:{...SHARES.T1.callsTotal,kits:.36,post_ui:.01},trisTotal:{...SHARES.T1.trisTotal}};},
    c=>{c.profiles.T3.ringLod1RadiusM=226;},
  ];
  for(const change of mutations){const c=choice();change(c);const result=validateRingChoice(c);assert.equal(result.ok,false,JSON.stringify(c));assert.ok(result.errors.length>0);}
  for(const c of [null,[],{}, {...choice(),option:'O4'}, {...choice(),decidedBy:'agent'}])assert.equal(validateRingChoice(c).ok,false);
  for(const [key,value]of [['callsTotal',650],['trisTotal',6e6],['gpuMemMiB',1536],['on',1],['ringMemMiB',-1],['cards','disk']]){const c=choice();c.profiles.T3[key]=value;assert.equal(validateRingChoice(c).ok,false,key);}
  for(const hlod of [{maxRadiusM:6000,rings:0,simplifyRings:[]},{maxRadiusM:6000,rings:4,simplifyRings:[4]},
    {maxRadiusM:6000,rings:4,simplifyRings:[1,1]},{maxRadiusM:6000,rings:4,simplifyRings:[],extra:true}]){const c=choice();c.profiles.T3.hlod=hlod;assert.equal(validateRingChoice(c).ok,false);}
});

test('RB1 option grid is deterministic, complete and contains valid templates',async()=>{
  const {optionGrid,validateRingChoice}=await load(),a=optionGrid(),b=optionGrid();assert.deepEqual(a,b);assert.ok(a.length>0);
  assert.equal(new Set(a.map(row=>row.id)).size,a.length);
  for(const option of ['O0','O1','O2','O3','O1+O2','O1+O3','O2+O3','O1+O2+O3'])for(const cards of ['whole','window'])
    assert.ok(a.some(row=>row.option===option&&Object.values(row.profiles).every(p=>p.cards===cards)),`${option}/${cards}`);
  for(const row of a){const {id,placeholder,...c}=row;assert.deepEqual(validateRingChoice(c),{ok:true,errors:[]},id);}
  for(const p of PROFILES){const radii=[...new Set(a.filter(row=>row.option==='O1').map(row=>row.profiles[p].ringLod1RadiusM))].sort((x,y)=>x-y),current=BUDGET[p].kitLodRadiusM[1];
    assert.ok(radii.includes(current));for(let r=Math.ceil(current*.5);r<=current;r+=10)assert.ok(radii.includes(r),`${p}/${r}`);
    for(let r=Math.ceil(current*.5/10)*10;r<=current;r+=10)assert.ok(radii.includes(r),`${p}/ordinary/${r}`);
    assert.ok(radii.every(r=>r>=10&&r<=current&&(r%10===0||r>=Math.ceil(current*.5)&&(r-Math.ceil(current*.5))%10===0)));
  }
});

test('RB1 window closed-disc edge rules attain the exact five needCells maxima',async()=>{
  const {windowCells}=await load();
  for(const r of [450,400,300,250,180]){
    const need=worstNeedCells(r),origins=[need.phase,[0,0],[225,225],[450,450],[-450,-450]],counts=[];
    for(const [x,z]of origins){const actual=windowCells(r,null,[x,z]);assert.deepEqual(actual,discCells(x,z,r));counts.push(actual.length);}
    assert.equal(Math.max(...counts),need.count,String(r));
    const cells=windowCells(r,null,need.phase),sectors=cells.slice(0,2).map(key=>({key}));assert.deepEqual(windowCells(r,sectors,need.phase),cells.slice(0,2));
  }
  assert.deepEqual(windowCells(450,['-1,0','0,0','1,0'],[0,0]),['-1,0','0,0','1,0']);
  for(const r of [-1,1800.001,NaN,Infinity])assert.throws(()=>windowCells(r,null,[0,0]),/radius/);
  assert.throws(()=>windowCells(10,null,[NaN,0]));
});

test('RB1 window arrangement retains all sampled masks and exact tangencies',async()=>{
  const {windowPatterns}=await load();
  for(const radius of [180,250,300,400,450]){
    const patterns=windowPatterns(radius),masks=new Set(patterns.map(p=>p.offsets.map(k=>k.join(',')).join(';')));
    assert.equal(Math.max(...patterns.map(p=>p.offsets.length)),worstNeedCells(radius).count);
    for(const p of patterns)assert.deepEqual(p.offsets.map(k=>k.join(',')),discCells(...p.phase,radius));
    for(let x=0;x<=450;x+=15)for(let z=0;z<=450;z+=15)assert.ok(masks.has(discCells(x,z,radius).join(';')),`${radius}/${x}/${z}`);
    assert.deepEqual(windowPatterns(radius),patterns,'deterministic phases and ids');
  }
});

test('RB1 Darwin resource census tolerates only vanished transient worker files and restores fs',async()=>{
  async function checkCensus({withScaleResourceAdapter}){
    const scaleDir=path.posix.resolve('/owned/scale'),J=(...a)=>path.posix.join(...a),payload=J(scaleDir,'work','payloads'),enoent=()=>Object.assign(new Error('vanished'),{code:'ENOENT'});
    const entry=(name,dir=false)=>({name,isDirectory:()=>dir});
    let missingCheckpoint=false;
    const io={
      statfsSync:()=>({blocks:100,bfree:99,bsize:4096}),readFileSync:()=>{throw Error('outside adapter');},
      readdirSync:file=>{if(file===scaleDir)return [entry('checkpoint'),entry('work',true)];if(file===J(scaleDir,'work'))return [entry('payloads',true)];if(file===payload)return [entry('gone'),entry('gone-dir',true)];if(file===J(payload,'gone-dir'))throw enoent();throw Error('unexpected read');},
      lstatSync:file=>{if(file.startsWith(payload+path.posix.sep)||missingCheckpoint&&file===J(scaleDir,'checkpoint'))throw enoent();return {blocks:file===J(scaleDir,'checkpoint')?16:0};},
    };
    const original={...io};
    await withScaleResourceAdapter({scaleDir,fsModule:io,platform:'darwin'},async()=>{const sample=io.statfsSync('/work');assert.equal((sample.blocks-sample.bfree)*sample.bsize,8192);assert.ok(Number(io.readFileSync('/sys/fs/cgroup/memory.current'))>0);});
    for(const key of Object.keys(original))assert.equal(io[key],original[key],key+' restored');
    missingCheckpoint=true;
    await assert.rejects(()=>withScaleResourceAdapter({scaleDir,fsModule:io,platform:'darwin'},async()=>io.statfsSync('/work')),e=>e.code==='ENOENT');
    for(const key of Object.keys(original))assert.equal(io[key],original[key],key+' restored after rejection');
  }
  await checkCensus(await import('../tools/gfx/rb1_cpu.mjs'));
  const windowsURL=new URL('../tools/gfx/rb1_cpu.mjs?rb1afu-win32',import.meta.url);
  const windowsProbeURL=new URL('../tools/qa/mac/ring_env_probe.mjs?rb1afu-win32',import.meta.url);
  // Exercise Windows path operations in both adapters on every host. Keep
  // the fake Darwin filesystem POSIX and leave Node's shared path untouched.
  const windowsPath='data:text/javascript,'+encodeURIComponent("import path from 'node:path';export default {...path.win32,posix:path.posix};");
  const hook=registerHooks({resolve(spec,context,next){
    if(spec==='node:path'&&[windowsURL.href,windowsProbeURL.href].includes(context.parentURL))return {url:windowsPath,shortCircuit:true};
    if(spec==='../qa/mac/ring_env_probe.mjs'&&context.parentURL===windowsURL.href)return {url:windowsProbeURL.href,shortCircuit:true};
    return next(spec,context);
  }});
  try{await checkCensus(await import(windowsURL.href));}finally{hook.deregister();}
});
