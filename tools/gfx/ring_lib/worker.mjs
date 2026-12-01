import fs from 'node:fs';
import path from 'node:path';
import {parentPort,workerData} from 'node:worker_threads';
import {gzipSync} from 'node:zlib';
import {processCell} from './cell.mjs';
import {atomicWrite} from './stream.mjs';
parentPort.on('message',async({key,fingerprints})=>{
  try{
    const cell=await processCell({...workerData,key,workDir:path.join(workerData.workDir,String(workerData.slot))});
    const file=path.join(workerData.checkpoints,key+'.json.gz');
    atomicWrite(file,gzipSync(JSON.stringify({...cell,fingerprints}),{level:6}));
    parentPort.postMessage({ok:true,key,file,records:cell.records,ms:cell.ms});
  }catch(e){parentPort.postMessage({ok:false,key,error:e.stack,failure:e.ringFailure});}
});
