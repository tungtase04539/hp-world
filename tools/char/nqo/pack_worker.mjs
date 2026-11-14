// The repo packer spreads a complete attribute array during its topology check.
// Large UV-seam meshes need a larger JS stack. Keep that resource local to this
// worker; do not change the read-only shared packer or a caller's Node flags.
import { parentPort, workerData, Worker, isMainThread } from 'node:worker_threads';
import { readGlb, writeGlb } from '../../lib/glb_io.mjs';
import { packGeometry } from '../../npc4_lite_geom.mjs';
if(!isMainThread){
  try{
    if(workerData.operation==='face'){
      const{protectFaceGeometry}=await import('./face_geometry.mjs'),r=await protectFaceGeometry(readGlb(Buffer.from(workerData.full)),readGlb(Buffer.from(workerData.lite)));parentPort.postMessage({bytes:writeGlb(r.glb),report:r.report});
    }else parentPort.postMessage({bytes:writeGlb(await packGeometry(readGlb(workerData)))});
  }catch(error){parentPort.postMessage({error:error.stack??String(error)});}
}
function withStack(workerData){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./pack_worker.mjs',import.meta.url),{workerData,resourceLimits:{stackSizeMb:16},execArgv:[]});
    const timer=setTimeout(()=>{worker.terminate();reject(Error('NQOC geometry worker timed out after 300 s'));},300000);
    worker.once('message',message=>{clearTimeout(timer);if(message.error)reject(Error(message.error));else resolve({glb:readGlb(Buffer.from(message.bytes)),report:message.report});});
    worker.once('error',error=>{clearTimeout(timer);reject(error);});
    worker.once('exit',code=>{clearTimeout(timer);if(code)reject(Error('NQOC geometry worker exit '+code));});
  });
}
export async function packWithStack(glb){return(await withStack(writeGlb(glb))).glb;}
export function protectFaceWithStack(full,lite){return withStack({operation:'face',full:writeGlb(full),lite:writeGlb(lite)});}
