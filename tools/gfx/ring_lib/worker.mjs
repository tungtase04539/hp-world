import path from 'node:path';
import {parentPort,workerData} from 'node:worker_threads';
import {processCell} from './cell.mjs';
import {atomicJSON} from './checkpoint.mjs';
parentPort.on('message',async({key,fingerprints})=>{
  try{
    const retain=workerData.probeKeys?.includes(key)??false;
    const cell=await processCell({...workerData,key,retain,workDir:retain?path.join(workerData.probeDir,key):path.join(workerData.workDir,String(workerData.slot))});
    const file=path.join(workerData.checkpoints,key+'.json.gz');
    const stored=atomicJSON(file,{...cell,fingerprints},{gzip:true});
    parentPort.postMessage({ok:true,key,file,checkpointSha256:stored.sha256,records:cell.records,ms:cell.ms});
  }catch(e){parentPort.postMessage({ok:false,key,error:e.stack,failure:e.ringFailure});}
});
