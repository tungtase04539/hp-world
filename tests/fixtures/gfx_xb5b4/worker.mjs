// Deliberately launched without the Three/DOM test loader.
import {parentPort,workerData} from 'node:worker_threads';
import * as parked from '../../../js/gfx/street/parked.js';
import {rawInput,run} from './input.mjs';
if(typeof globalThis.document!=='undefined'||typeof globalThis.window!=='undefined')throw Error('Worker planner imported browser globals');
parentPort.postMessage(run(parked,rawInput(),workerData.cells));
parentPort.close();
