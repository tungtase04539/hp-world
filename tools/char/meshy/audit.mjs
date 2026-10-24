// Reconcile cached receipts offline, then make one free balance request.
import fs from 'node:fs';
import path from 'node:path';
import {recordTask,makeClient,balance,validateArchive,sealArchiveFromReceipt} from '../../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/meshy';
for(const tag of fs.readdirSync(path.join(root,'out'))) {
 const folder=path.join(root,'out',tag),h=path.join(folder,'handle.json'),r=path.join(folder,'result.json');
 if(!fs.existsSync(h)||!fs.existsSync(r))continue;
 const handle=JSON.parse(fs.readFileSync(h,'utf8')),task=JSON.parse(fs.readFileSync(r,'utf8'));
 if(!task.files?.length||!task.files.every(f=>fs.existsSync(f)&&fs.statSync(f).size>0))throw Error(`Incomplete archive ${tag}`);
 if(!validateArchive(task.files))sealArchiveFromReceipt(task);
 if(!validateArchive(task.files))throw Error(`Archive integrity failed ${tag}`);
 await recordTask(handle,task);
}
const state=makeClient().state();
const result={at:new Date().toISOString(),used:state.used,cap:600,headroom:600-state.used,balance:await balance(),uncertain:state.uncertain,tasks:[...state.tasks.values()].map(r=>({tag:r.tag,task_id:r.task_id,endpoint:r.endpoint,status:r.status,consumed_credits:r.consumed_credits,params:r.params}))};
if(result.used>600||result.uncertain.length)throw Error('Budget/uncertain task audit failed');
fs.writeFileSync(path.join(root,'audit.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify(result));
