import {parentPort,workerData} from 'node:worker_threads';
import {facadePass} from '../../../js/gfx/street/facade.js';
import {run} from './frontages.mjs';
parentPort.postMessage(run(facadePass,workerData.options,{},workerData.cells).result);
