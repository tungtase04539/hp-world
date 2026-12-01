import test from 'node:test';
import assert from 'node:assert/strict';
import { BUDGET, evaluate } from '../js/gfx/budget.js';
const sample = p => {const b=BUDGET[p];return {frameP95:1000/60,cpuFrameP95:b.cpuFrameMs,cpuRenderP95:b.cpuRenderMs,gpuP95:b.gpuMs,callsP95:{main:b.callsMain,total:b.callsTotal},trisP95:{total:b.trisTotal},texMiB:b.gpuMemMiB,geoMiB:0,rtMiB:0,renderMP:b.maxRenderMP,gfx2TexMiB:b.gfx2TexMiB,programs:20+b.programsOverBase,programsBase:20};};
test('X0b equality passes and each measurement over its boundary fails',()=>{
  const s=sample('T1');assert.equal(evaluate('T1',s).pass,true);
  for(const key of ['frameP95','cpuFrameP95','cpuRenderP95','gpuP95','texMiB','renderMP','gfx2TexMiB','programs'])assert.equal(evaluate('T1',{...s,[key]:s[key]+.001}).pass,false,key);
  assert.equal(evaluate('T1',{...s,renderScale:.5,frameP95:40}).pass,false);
  assert.equal(evaluate('T1',{...s,frameP95:40}).targetFps,60);
});
test('X0b GPU absence is skipped and programs need an explicit baseline',()=>{
  const s=sample('T2M');s.gpuP95=null;delete s.programsBase;
  const r=evaluate('T2M',s);assert.equal(r.pass,true);
  assert.equal(r.rows.find(x=>x.key==='gpuMs').skipped,'no-gpu-timer');
  assert.equal(r.rows.find(x=>x.key==='gpuMs').ok,null);
  assert.equal(r.rows.find(x=>x.key==='programsOverBase').skipped,'missing');
  assert.equal(evaluate('T2M',{...s,programsBase:0}).pass,false);
  assert.throws(()=>evaluate('touch',s),/profile/i);
  assert.equal(evaluate('T3',{...sample('T3'),frameP95:1000/120},{targetFps:120}).pass,true);
});
test('X0b empty window cannot report a budget pass',()=>assert.equal(evaluate('T1',{n:0}).pass,false));
