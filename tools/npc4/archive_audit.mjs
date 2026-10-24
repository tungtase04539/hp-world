import fs from 'node:fs';
import {makeClient,validateArchive} from '../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/npc4',c=makeClient({root}),tasks=[...c.state().tasks.values()];
let files=0;
for(const task of tasks){
 if(task.status!=='SUCCEEDED')throw Error('Remote task incomplete: '+task.tag);
 const receipt=JSON.parse(fs.readFileSync(root+'/receipts/'+task.tag+'/result.json'));
 if(receipt.id!==task.task_id||receipt.status!=='SUCCEEDED'||!validateArchive(receipt.files))throw Error('Archive integrity failed: '+task.tag);
 files+=receipt.files.length;
}
if(tasks.length!==46||c.state().used!==482)throw Error('Task/credit reconciliation failed');
const report={at:new Date().toISOString(),tasks:tasks.length,files,credits:c.state().used,sha256Verified:true};
fs.writeFileSync(root+'/archive_audit.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
