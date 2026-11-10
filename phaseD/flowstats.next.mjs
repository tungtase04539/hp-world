import * as HPW from './env.mjs';
import fs from 'node:fs';
import {flowMetrics} from './flow_metrics.mjs';
const all=fs.readFileSync(`${HPW.HPW_WORK}/phaseD/final_gate.log`,'utf8').split(/\r?\n/);
const since=process.argv[2];const start=since?Math.max(0,all.findIndex(l=>l.startsWith(since))):0;
console.log(JSON.stringify(flowMetrics(all.slice(start)),null,2));
