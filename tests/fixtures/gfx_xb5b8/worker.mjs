import '../../net/register.mjs';
import {parentPort,workerData} from 'node:worker_threads';
import {shard} from './integration.mjs';
parentPort.postMessage(shard(workerData.cells));
