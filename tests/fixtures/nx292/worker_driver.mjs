import {workerData} from 'node:worker_threads';

// Import the unchanged worker branch, which computes and sends the real hash.
await import(workerData.entry);
if(workerData.mode==='hash-then-nonzero')process.exit(23);
