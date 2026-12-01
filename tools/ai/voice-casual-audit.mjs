import fs from 'node:fs/promises';
import {get,ROOT} from './ai33.mjs';
const dir=ROOT+'/pilot/voice_casual';
const rows=new Map();let total;
for(let page=1;page<=10000;page++){
 const r=await get('/v1/tasks?'+new URLSearchParams({page:String(page),limit:'100'}));
 const list=r.data??r.tasks;
 if(!Array.isArray(list))throw Error('Unknown task list shape');
 total??=Number(r.total);
 if(Number(r.total)!==total)throw Error('Queue changed during audit');
 for(const x of list)rows.set(x.id,x);
 if(rows.size===total)break;
 if(!list.length||rows.size>total)throw Error('Incomplete queue audit');
}
const active=[...rows.values()].filter(x=>!['done','error','failed','deleted','completed','success','cancelled','canceled'].includes(x.status));
const summary={utc:new Date().toISOString(),total,observed:rows.size,active:active.map(x=>({id:x.id,status:x.status})),credits:await get('/v1/credits')};
await fs.writeFile(dir+'/final-queue.json',JSON.stringify(summary,null,2));console.log(summary);
