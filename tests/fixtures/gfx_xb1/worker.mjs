import {parentPort,workerData as d} from 'node:worker_threads';
import {sample} from '../../../js/gfx/kits/variant.js';
if(d.mode==='sample')parentPort.postMessage(Array.from({length:100},(_,seed)=>sample(d.kit,seed,d.ctx,d.near)));
