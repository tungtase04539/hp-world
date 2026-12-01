import test from 'node:test';
import assert from 'node:assert/strict';
import { abba, CSV_HEADER, csvRow, validRow, pairedSummary } from '../tools/qa/gfx/perf_gate_lib.mjs';
test('X0b ABBA order and schema 5 header are stable',()=>{
  assert.equal(abba(2).map(x=>x.side).join(''),'ABBAABBA');assert.deepEqual(abba(1).map(x=>x.order),[0,1,2,3]);
  assert.equal(CSV_HEADER,'schema,phase,run,pair,order,side,GPU,TIER,profile,profileSource,renderScale,viewport,view,targetFps,valid,frame_p50,frame_p95,frame_p99,frame_min,cpu_frame_p50,cpu_frame_p95,cpu_render_p95,gpu_p50,gpu_p95,calls_main,calls_shadow,calls_post,calls_total,tris_main,tris_shadow,tris_post,tris_total,programs,tex_MiB,geo_MiB,rt_MiB,host_stalls,errors');
  assert.ok(csvRow({GPU:'a,b',schema:5}).includes('"a,b"'));
});
test('X0b software rows are invalid and paired deltas are medians of ABBA pairs',()=>{
  assert.equal(validRow('ANGLE SwiftShader',false),0);assert.equal(validRow('real',true),0);assert.equal(validRow('llvmpipe',false),0);assert.equal(validRow('real',false),1);
  const rows=[];for(let pair=0;pair<5;pair++)for(const [order,side,value] of [[0,'A',10],[1,'B',12+pair],[2,'B',14+pair],[3,'A',12]])rows.push({pair,order,side,view:'C1',viewport:'640x360',valid:1,calls_total:value});
  const s=pairedSummary(rows,['calls_total']);assert.equal(s.overall.calls_total.medianDelta,4);assert.equal(s.overall.calls_total.signConsistency,1);assert.equal(s.timingVerdict,null);
});
test('X0b software summaries omit timing deltas even with populated timings',()=>{
  const rows=abba(1).map(r=>({...r,viewport:'640x360',view:'C1',valid:0,frame_p95:r.side==='B'?2:1,calls_total:r.side==='B'?20:10}));
  const s=pairedSummary(rows);assert.equal(s.overall.frame_p95,undefined);assert.equal(s.overall.calls_total.medianDelta,10);assert.equal(s.timingVerdict,null);
});
