import {parentPort,workerData} from 'node:worker_threads';
import {assignPass1} from '../../../js/gfx/kits/signature.js';
parentPort.postMessage(assignPass1(workerData.buildings,workerData.kits));
