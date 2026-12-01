// Labelled scheduling controls. Successful coverage uses assign_worker.mjs itself.
import {parentPort,workerData} from 'node:worker_threads';
import {assignPass1} from '../../../../js/gfx/kits/signature.js';
const {nx290Mode:mode,nx290Port:port,buildings,kits}=workerData;
port.postMessage('ready');
port.once('message',()=>{
 if(mode==='park'){port.on('message',()=>{});return;}
 if(mode==='early-error')throw Error('NX290 controlled early error');
 if(mode==='no-result'){port.close();return;}
 if(mode==='non-array'){parentPort.postMessage({});port.close();return;}
 const result=assignPass1(buildings,kits);
 if(mode==='partial')result.pop();
 if(mode==='oversized')result.push(result[0]);
 if(mode==='sparse')delete result[0];
 if(mode==='null-row')result[0]=null;
 parentPort.postMessage(result);
 if(['message-23','message-error','duplicate'].includes(mode))port.once('message',()=>{
  if(mode==='message-23')process.exit(23);
  if(mode==='message-error')throw Error('NX290 controlled error after result');
  parentPort.postMessage(result);port.close();
 });
 else if(mode==='hold')port.once('message',()=>port.close());
 else port.close();
});
