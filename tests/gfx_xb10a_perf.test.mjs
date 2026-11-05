import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadScenes,resolveCamera,conditionToHook} from '../tools/qa/gfx/golden_lib.mjs';
import {LM} from '../js/mapdata.js';
const root=fileURLToPath(new URL('../',import.meta.url)),data=await loadScenes();
function cli(extra=[],{defaults=false}={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb10-cli-')),trace=path.join(dir,'trace.jsonl');
  const r=spawnSync(process.execPath,['--import',path.join(root,'tests/net/register.mjs'),'--loader',path.join(root,'tests/fixtures/gfx_xb10a/mock_loader.mjs'),path.join(root,'tools/qa/gfx/perf_gate.mjs'),'--software',...(defaults?[]:['--pairs','1','--tier','1','--profile','T1']),'--a-root',root,'--b-root',root,'--out',path.join(dir,'out'),...extra],{cwd:root,env:{...process.env,XB10_TRACE:trace},encoding:'utf8',timeout:30000});
  const events=fs.existsSync(trace)?fs.readFileSync(trace,'utf8').trim().split('\n').map(JSON.parse):[];
  return {dir,r,events,clean:()=>fs.rmSync(dir,{recursive:true,force:true})};
}
test('XB10a existing golden CLI resolves finite C1 world coordinates and HH:MM',()=>{
  const run=cli(['--views','golden','--limit','1']);try {
    const tp=run.events.find(e=>e.kind==='teleport')?.value,expected=resolveCamera(data.scenes[0],'walk',LM);
    assert.ok(tp?.every(Number.isFinite),'golden teleport must contain finite world coordinates');
    assert.equal(tp[0],expected.eye[0]);assert.equal(tp[1],expected.eye[2]);
    const times=run.events.filter(e=>e.kind==='time').map(e=>e.value);assert.ok(times.includes(13/18),'17:20 must become 13/18, not NaN');
    assert.equal(run.r.status,0,run.r.stderr);
  } finally {run.clean();}
});
test('XB10a existing golden CLI records 48 distinct condition/camera cells and live dynamics',()=>{
  const run=cli(['--views','golden']);try {
    assert.equal(run.r.status,0,run.r.stderr);
    const csv=fs.readFileSync(path.join(run.dir,'out/perf.csv'),'utf8').trim().split('\n'),viewIndex=csv[0].split(',').indexOf('view');
    const ids=new Set(csv.slice(1).map(r=>r.split(',')[viewIndex]));assert.equal(ids.size,48);
    for(const s of data.scenes)for(const cond of ['main','variant'])for(const cam of ['walk','bike','high'])assert.ok(ids.has(`${s.id}_${cond}_${cam}`));
    assert.ok(run.events.filter(e=>e.kind==='launch').every(e=>!e.value.extra.includes('traffic=off')&&!e.value.extra.includes('perfstatic=1')));
    assert.ok(!run.events.some(e=>e.kind==='traffic'&&e.value===false));
    const raw=JSON.parse(fs.readFileSync(path.join(run.dir,'out/windows.json')));
    const wet=raw.records.filter(r=>r.expectedPins.wetness!==null);assert.ok(wet.length>0);
    for(const record of wet){assert.equal(record.pins.wetness,record.expectedPins.wetness,'pin must override the weather writer');assert.equal(record.pins.renderedWetness,record.expectedPins.wetness);}
  }finally {run.clean();}
});
test('XB10a golden flags reach both URLs and keyed raw windows',()=>{
  const run=cli(['--views','golden','--limit','1','--flags-a','gfx2=0','--flags-b','gfx2=1']);try{
    assert.equal(run.r.status,0,run.r.stderr);const launches=run.events.filter(e=>e.kind==='launch');assert.equal(launches.length,2);
    launches.forEach((e,i)=>assert.ok(e.value.extra.endsWith('&gfx2='+i)));
    const raw=JSON.parse(fs.readFileSync(path.join(run.dir,'out/windows.json')));
    assert.equal(new Set(raw.records.map(r=>r.key)).size,4);
    raw.records.forEach(r=>assert.equal(r.flags,r.side==='A'?'gfx2=0':'gfx2=1'));
  }finally{run.clean();}
});
test('XB10a flags reach both legacy URLs; empty flags preserve d13/std defaults byte for byte',()=>{
  for(const views of ['std','d13'])for(const flags of [[],['--flags-a','gfx2=0','--flags-b','gfx2=1']]){
    const run=cli(['--views',views,'--limit','1',...flags]);try{
      assert.equal(run.r.status,0,run.r.stderr);const launches=run.events.filter(e=>e.kind==='launch');assert.equal(launches.length,2);
      launches.forEach((e,i)=>assert.equal(e.value.extra,'&qaTier=1&time=10&timefreeze=1&weather=clear&traffic=off&aq=0&qaProfile=T1'+(flags.length?'&gfx2='+i:'')));
    }finally{run.clean();}
  }
});
test('XB10a legacy omitted options preserve tier, viewport, default d13 and five ABBA groups',()=>{
  for(const extra of [[],['--views','std']]){const run=cli([...extra,'--limit','1'],{defaults:true});try{
    assert.equal(run.r.status,0,run.r.stderr);const launches=run.events.filter(e=>e.kind==='launch');assert.equal(launches.length,2);
    for(const event of launches){assert.equal(event.value.extra,'&qaTier=2&time=10&timefreeze=1&weather=clear&traffic=off&aq=0');assert.deepEqual(event.value.viewport,{width:1280,height:720});assert.equal(event.value.quality,null);}
    const summary=JSON.parse(fs.readFileSync(path.join(run.dir,'out/summary.json')));assert.equal(summary.pairs,5);assert.equal(summary.targetFps,60);assert.equal(summary.rows,20);
  }finally{run.clean();}}
});
test('XB10a exactly three date leaves change; E10 camera ownership remains untouched',()=>{
  const old=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb10a/golden_base.json',import.meta.url)));
  for(const [id,date]of [['C4','2026-06-20'],['C8','2026-06-20'],['C7','2026-12-28']])old.scenes.find(s=>s.id===id).conditions.variant.date=date;
  assert.deepEqual(data,old);assert.equal(data.scenes[6].conditions.main.date,'2026-06-10');
});
test('XB10a helper preserves phone overrides before resolving bike eye/target and selection',async()=>{
  const {goldenViews,flagsSuffix}=await import('../tools/qa/gfx/xb10_perf_golden.mjs');
  const cells=goldenViews(data,'phone');assert.equal(cells.length,48);assert.equal(goldenViews(data,'pc','main-walk-high').length,16);
  const scene=structuredClone(data.scenes[0]);Object.assign(scene.cameras.walk,scene.cameras.walk.renders.phone);
  const c=cells[0],expected=resolveCamera(scene,'walk',LM);assert.equal(c.pose.fov,90);assert.equal(c.pose.eye[0],expected.eye[0]);assert.equal(c.pose.target[0],expected.target[0]);assert.equal(c.pose.target[2],expected.target[2]);assert.deepEqual(c.pins,conditionToHook(scene.conditions.main));
  const bike=cells[1];assert.ok(Math.abs(Math.hypot(bike.pose.eye[0]-bike.pose.target[0],bike.pose.eye[2]-bike.pose.target[2])-10)<1e-9);
  assert.equal(flagsSuffix(''),'');assert.throws(()=>flagsSuffix('time=0'));assert.throws(()=>flagsSuffix('gfx2=1&gfx2=0'));
});
