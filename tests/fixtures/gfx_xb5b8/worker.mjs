import '../../net/register.mjs';
import {parentPort,workerData} from 'node:worker_threads';
import {integrated,canonical} from './scene.mjs';
import {placeStreet} from '../../../js/gfx/street/place.js';
const input=integrated(7,3);
if(workerData.shuffle)input.bays=[...input.bays].reverse();
parentPort.postMessage(canonical(placeStreet(input,{cells:workerData.cells,sequence:workerData.sequence})));
