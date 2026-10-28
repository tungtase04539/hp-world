import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { measureTraffic, trafficAcceptance } from '../../tools/qa/traffic_jam_metrics.mjs';

// Real road geometry, original fleet density, all retired vehicles included.
// A failing acceptance gate is intentional evidence; never relax it to merge.
test('three real traffic clusters meet FIX_SPEC after fifteen simulated minutes', {timeout:900000}, async()=>{
  const report=await measureTraffic();
  const baseline=process.env.HP_TRAFFIC_BASELINE?JSON.parse(fs.readFileSync(process.env.HP_TRAFFIC_BASELINE,'utf8')):null;
  if(process.env.HP_TRAFFIC_OUT)fs.writeFileSync(process.env.HP_TRAFFIC_OUT,JSON.stringify(report,null,2));
  assert.deepEqual(trafficAcceptance(report,baseline),[], 'FIX_SPEC acceptance failures');
});
