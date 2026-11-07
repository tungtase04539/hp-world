import {parentPort,workerData} from 'node:worker_threads';
import {buildLod1Chunks} from '../../../js/gfx/kits/lod1.js';
parentPort.postMessage(buildLod1Chunks(workerData.input,workerData.options));
