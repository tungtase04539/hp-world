import * as HPW from './env.mjs';
import fs from 'node:fs';
import {utilMetrics} from './util_metrics.mjs';
const i=process.argv.indexOf('--day'),day=(i>=0?process.argv[i+1]:new Date().toISOString()).slice(0,10);
let lines=[];try{lines=fs.readFileSync(`${HPW.HPW_WORK}/phaseD/util.log`,'utf8').split(/\r?\n/);}catch{}
console.log(JSON.stringify(utilMetrics(lines,day),null,2));
