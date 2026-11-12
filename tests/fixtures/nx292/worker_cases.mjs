import {parentPort,workerData} from 'node:worker_threads';

const {mode,ready,hash}=workerData;
const hold=()=>parentPort.on('message',command=>{
 if(command==='finish')parentPort.close();
});
if(mode==='early-error')throw new Error('NX292 early worker error');
if(mode==='silent-exit')process.exit(0);
if(mode==='success'||mode==='abort-after-result'){
 parentPort.postMessage(hash);hold();
}else if(mode==='hash-then-nonzero'){
 parentPort.postMessage(hash);process.exit(23);
}else if(mode==='duplicate'){
 parentPort.postMessage(hash);parentPort.postMessage(hash);hold();
}else if(mode==='error-after-result'){
 parentPort.postMessage(hash);throw new Error('NX292 error after result');
}else if(mode==='never-finishing')hold();
else throw new Error('Unknown NX292 worker case');
ready.postMessage('ready');ready.close();
