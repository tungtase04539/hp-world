// Uses the existing file-only secret reader, admission control, and append-only ledgers.
import fs from 'node:fs/promises';
import {create, task, get, ROOT} from './ai33.mjs';
const dir=ROOT+'/pilot/voice_casual';
const jp=dir+'/session.json';
let session;
try { session=JSON.parse(await fs.readFile(jp,'utf8')); }
catch (error) { if(error.code!=='ENOENT')throw error;const b=JSON.parse(await fs.readFile(ROOT+'/budget.json','utf8'));session={startSpent:b.spent,cap:12000,utc:new Date().toISOString(),creditsBefore:await get('/v1/credits')};await fs.writeFile(jp,JSON.stringify(session,null,2)); }
const file=process.argv[2];const jobs=JSON.parse(await fs.readFile(file,'utf8'));
let results=[];try{results=JSON.parse(await fs.readFile(file+'.results.json','utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
const save=()=>fs.writeFile(file+'.results.json',JSON.stringify(results,null,2));
const batchSize=Number(process.argv[3]||5);
if(!Number.isInteger(batchSize)||batchSize<1||batchSize>5)throw Error('Batch size must be 1..5');
for(let offset=0;offset<jobs.length;offset+=batchSize){
const batch=jobs.slice(offset,offset+batchSize);
for(const j of batch){
 let r=results.find(r=>r.assetId===j.assetId);
 if(!r){
  // A shorter revision or early retake may already live in another batch file.
  for(const f of (await fs.readdir(dir)).filter(f=>f.endsWith('.results.json'))){
   const found=JSON.parse(await fs.readFile(dir+'/'+f,'utf8')).find(x=>x.assetId===j.assetId);
   if(found){
    if(JSON.stringify(found.payload)!==JSON.stringify(j.payload))throw Error('Recorded asset payload differs; inspect before resuming');
    r={...found,job:j};results.push(r);await save();break;
   }
  }
 }
 if(!r){
  const b=JSON.parse(await fs.readFile(ROOT+'/budget.json','utf8'));
  const reserved=Object.values(b.reservations).filter(r=>r.assetId?.startsWith('casual')||r.assetId?.startsWith('retake_casual')).reduce((s,r)=>s+r.estimate,0);
  const ids=new Set();for(const f of (await fs.readdir(dir)).filter(f=>f.endsWith('.results.json'))){for(const r of JSON.parse(await fs.readFile(dir+'/'+f,'utf8')))ids.add(r.taskId);}
  const ownSpent=[...ids].reduce((s,id)=>s+Number(b.tasks[id]||0),0);
  const estimate=[...j.payload.text].length*4+100;
  if(ownSpent+reserved+estimate>session.cap)throw Error('Casual cap including all reservations');
  r=await create('tts',j.payload,{assetId:j.assetId,estimate,budget:Math.min(100000,b.spent+session.cap-ownSpent),out:dir+'/raw/'+j.assetId,model:'eleven_v3'});
  results.push({...r,job:j});r=results.at(-1);await save();
 }
}
for(const j of batch){
 const r=results.find(r=>r.assetId===j.assetId);
 while(!['done','error','failed','deleted'].includes(r.status)){
  Object.assign(r,await task(r.taskId,{wait:false}));await save();
  if(!['done','error','failed','deleted'].includes(r.status))await new Promise(r=>setTimeout(r,3000));
 }
 console.log(r.assetId,r.status,r.cost,r.files?.length);
 if(r.status!=='done'||!r.files?.length)throw Error('Inspect terminal task before continuing');
}
}
