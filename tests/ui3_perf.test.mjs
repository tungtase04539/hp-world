import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareQuartets,percentile,metricDelta,VIEWS} from '../tools/qa/ui3_perf_stats.mjs';
import {externalWork} from '../tools/qa/ui3_perf_host.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('exclusive-host gate distinguishes own ancestry/browser from peer automation',()=>{
  const rows=[{id:1,parent:0,name:'node.exe',script:'oa_codex.mjs'},
    {id:2,parent:1,name:'codex.exe'},{id:3,parent:2,name:'node.exe',script:'ui3_perf.mjs'},
    {id:4,parent:3,name:'chrome.exe',browserMain:true},
    {id:5,parent:0,name:'node.exe',script:'oa_codex.mjs',task:'UI3-PERF.md'},
    {id:6,parent:0,name:'chrome.exe',browserMain:true},
    {id:7,parent:0,name:'node.exe',script:'deploy_pages.mjs'}];
  assert.deepEqual(externalWork(rows,3).map(p=>p.id),[5,6,7]);
});
test('quartet inference refuses missing independent repeats and malformed samples',()=>{
  assert.throws(()=>compareQuartets([[1,2,1,2]]),/three/);
  assert.throws(()=>compareQuartets([[1,2,1,2],[1,2,1,2],[1,NaN,1,2]]),/quartet/);
  assert.deepEqual(VIEWS.map(v=>v[0]),['cam_spawn','street_s482','junction_quanhoa','high_center','lake']);
});
test('bootstrap keeps paired runs and detects an imposed regression deterministically',()=>{
  const q=[[10,14,10,14],[11,15,11,15],[12,16,12,16]];
  const result=compareQuartets(q);assert.deepEqual(result,compareQuartets(q));
  assert.equal(result.delta,4);assert.deepEqual(result.deltaCI95,[4,4]);
  assert.equal(result.nonOverlapping,true);
  const equal=compareQuartets(q.map(([a,,b])=>[a,a,b,b]));
  assert.deepEqual(equal.deltaCI95,[0,0]);assert.equal(equal.nonOverlapping,false);
});
test('p95 is nearest rank; DOM counters are differences over elapsed seconds',()=>{
  assert.equal(percentile(Array.from({length:90},(_,i)=>i+1)),86);
  const a={LayoutCount:10,RecalcStyleCount:12,LayoutDuration:1,RecalcStyleDuration:2,TaskDuration:3,JSHeapUsedSize:100};
  const b={LayoutCount:14,RecalcStyleCount:18,LayoutDuration:1.4,RecalcStyleDuration:2.6,TaskDuration:4,JSHeapUsedSize:200};
  const d=metricDelta(a,b,2);assert.equal(d.LayoutCountPerSecond,2);assert.equal(d.RecalcStyleCountPerSecond,3);assert.equal(d.JSHeapUsedSize,200);
  assert.throws(()=>metricDelta(a,b,0),/duration/);assert.throws(()=>metricDelta({},b,1),/Missing/);
});
test('acceptance never treats an absent matrix as GO; imposed regression and scene drift fail',()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'hp-ui3-perf-stats-'));
  const script=fileURLToPath(new URL('../tools/qa/ui3_perf_summarize.mjs',import.meta.url));
  const config={base:'fixture-base',head:'fixture-head',sourceFingerprint:'fixture-fingerprint',views:VIEWS};
  const summarize=()=>{const result=spawnSync(process.execPath,[script,folder],{encoding:'utf8',windowsHide:true});assert.ok([0,2].includes(result.status),result.stderr);return JSON.parse(fs.readFileSync(path.join(folder,'summary.json'),'utf8'));};
  try{
    fs.writeFileSync(path.join(folder,'config.json'),JSON.stringify(config));
    const empty=summarize();assert.equal(empty.status,'NO-GO');assert.equal(empty.missing.length,96);
    const ids=['walk-hud','phone-home-day','phone-home-night','phone-map-day','phone-map-night','dialogue-day','dialogue-night','hud-day','hud-night','day-night-transition'];
    for(const gpu of ['igpu','dgpu'])for(const tier of [1,3])for(let q=0;q<3;q++)for(let slot=0;slot<4;slot++)for(const mobile of [false,true]){
      const name=`${gpu}-t${tier}-q${q}-${slot}-${slot%2?'on':'off'}-${mobile?'touch':'pc'}`;
      const row={name,head:config.head,sourceFingerprint:config.sourceFingerprint,status:'measured',hostCpu:[1,2,3],tier,gpu:gpu==='igpu'?'Radeon 890M':'RTX 4060',hpReadyMs:100,startReadyMs:150,
        views:Object.fromEntries(VIEWS.map(([id])=>[id,{fps:60,p95:17,cpuP95Ms:3,calls:100,tris:1000}])),
        states:ids.map(id=>({id,fps:60,p95:17,dom:{LayoutCountPerSecond:2,RecalcStyleCountPerSecond:2,LayoutDurationPerSecond:.001,RecalcStyleDurationPerSecond:.001,JSHeapUsedSize:1000}}))};
      fs.writeFileSync(path.join(folder,name+'.json'),JSON.stringify(row));
    }
    const clean=summarize();assert.equal(clean.status,'GO');assert.equal(clean.validRuns,96);
    for(let q=0;q<3;q++)for(const slot of [1,3]){
      const filename=path.join(folder,`igpu-t1-q${q}-${slot}-on-pc.json`),row=JSON.parse(fs.readFileSync(filename,'utf8'));
      row.states[0].p95=30;fs.writeFileSync(filename,JSON.stringify(row));
    }
    const regressed=summarize();assert.equal(regressed.status,'NO-GO');assert.ok(regressed.regressions.some(r=>r.metric==='walk-hud/p95'&&r.deltaCI95[0]>0));
    const filename=path.join(folder,'dgpu-t3-q0-0-off-touch.json'),row=JSON.parse(fs.readFileSync(filename,'utf8'));
    row.views.cam_spawn.tris++;fs.writeFileSync(filename,JSON.stringify(row));
    assert.ok(summarize().sceneMismatches.length>0);
  }finally{
    assert.equal(path.dirname(folder),os.tmpdir());assert.ok(path.basename(folder).startsWith('hp-ui3-perf-stats-'));fs.rmSync(folder,{recursive:true,force:true});
  }
});
