import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { BANNED } from './oa_image.mjs';
import { guardText } from './ds_min.mjs';
import { reserve, settle, append, entries, ceiling, cost, spent } from './oa_image_budget.mjs';
export function loadPrompts(file) {
  const ids=new Set();return fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean).map(line=>{
    const r=JSON.parse(line);if(!/^[a-zA-Z0-9_-]{1,80}$/.test(r.id)||ids.has(r.id))throw Error('Invalid/duplicate id');ids.add(r.id);
    if(typeof r.prompt!=='string'||!r.prompt.trim()||BANNED.test(r.prompt))throw Error('Missing/banned prompt');
    if(r.background!==undefined&&!['opaque','transparent','auto'].includes(r.background))throw Error('Invalid background');
    r.prompt=guardText(r.prompt,'oa_image_batch');ceiling(r);return {id:r.id,prompt:r.prompt,size:r.size,quality:r.quality,model:r.model,...(r.background?{background:r.background}:{})};
  });
}
async function main() {
 const arg=(n,d)=>{const i=process.argv.indexOf('--'+n);return i<0?d:process.argv[i+1];};
 const command=process.argv[2], out=path.resolve(arg('out','C:/Users/Admin/hp-world-work/imga/batch'));
 fs.mkdirSync(out,{recursive:true});const stateFile=path.join(out,'batch-state.json');
 const save=s=>{fs.writeFileSync(stateFile+'.tmp',JSON.stringify(s,null,2));fs.renameSync(stateFile+'.tmp',stateFile);};
 const key=()=>fs.readFileSync('C:/Users/Admin/.openai/key','utf8').trim();
 async function api(route,options={},raw=false) {const r=await fetch('https://api.openai.com/v1'+route,{...options,headers:{authorization:'Bearer '+key(),...options.headers},signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('OpenAI HTTP '+r.status+': '+(await r.text()).slice(0,400));return raw?r.text():r.json();}
 if(command==='prepare'||command==='submit') {
   if(fs.existsSync(stateFile))throw Error('State exists; use poll to resume, or choose new directory');
   const rows=loadPrompts(arg('input')),usd=rows.reduce((s,r)=>s+ceiling(r),0);
   if(!rows.length)throw Error('Empty input');
   const input=rows.map(r=>JSON.stringify({custom_id:r.id,method:'POST',url:'/v1/images/generations',body:{model:r.model,prompt:r.prompt,size:r.size,quality:r.quality,n:1,...(r.background?{background:r.background}:{})}})).join('\n')+'\n';
   fs.writeFileSync(path.join(out,'requests.jsonl'),input);console.log(JSON.stringify({count:rows.length,reserveUSD:usd,committedUSD:spent()}));
   if(command==='prepare')return;
   const reservation=randomUUID();await reserve(reservation,usd,{batch:true,prompts:rows});
   const state={reservation,rows,stage:'reserved'};save(state);
   // Never automatically resubmit after a network ambiguity: inspect files/batches with this reservation metadata.
   const form=new FormData();form.set('purpose','batch');form.set('file',new Blob([input],{type:'application/jsonl'}),'facades.jsonl');
   const file=await api('/files',{method:'POST',body:form});state.input_file_id=file.id;save(state);
   const batch=await api('/batches',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({input_file_id:file.id,endpoint:'/v1/images/generations',completion_window:'24h',metadata:{reservation}})});
   state.batch_id=batch.id;state.stage=batch.status;save(state);console.log(JSON.stringify(batch));return;
 }
 if(command!=='poll')throw Error('Usage: oa_image_batch.mjs prepare|submit --input prompts.jsonl --out dir | poll --out dir [--wait]');
 const state=JSON.parse(fs.readFileSync(stateFile,'utf8'));if(state.stage==='downloaded')return;if(!state.batch_id)throw Error('Submission ambiguous; inspect reservation '+state.reservation);
 for(;;) {
   const batch=await api('/batches/'+state.batch_id);state.stage=batch.status;save(state);console.log(JSON.stringify({id:batch.id,status:batch.status,counts:batch.request_counts}));
   if(['completed','failed','expired','cancelled'].includes(batch.status)) {
     const seen=new Set(entries().filter(r=>r.batch_id===batch.id&&r.event==='image').map(r=>r.id));
     for(const [kind,id] of [['output',batch.output_file_id],['error',batch.error_file_id]])if(id){
       const raw=await api('/files/'+id+'/content',{},true);fs.writeFileSync(path.join(out,kind+'.jsonl'),raw);
       for(const line of raw.split(/\r?\n/).filter(Boolean)){
         const r=JSON.parse(line), source=state.rows.find(x=>x.id===r.custom_id);if(!source)throw Error('Unknown custom_id');
         const body=r.response?.body,files=[];
         for(const [i,d] of (body?.data||[]).entries()){if(!d.b64_json)throw Error('Missing image bytes');const f=path.join(out,source.id+'-'+i+'.png');fs.writeFileSync(f,Buffer.from(d.b64_json,'base64'));files.push(f);}
         if(body?.usage&&!seen.has(source.id)){append({event:'image',batch:true,batch_id:batch.id,reservation:state.reservation,...source,n:files.length,files,usage:body.usage,usd:cost(body.usage,true),status:r.response.status_code});seen.add(source.id);}
         else if(files.length&&!seen.has(source.id))throw Error('Missing usage; reservation retained for reconciliation');
       }
     }
     // Terminal partial results are saved. A failed batch with no output is still reconcilable via error.jsonl.
     if (seen.size < (batch.request_counts?.completed || 0)) throw Error('Incomplete billable results; reservation retained');
     await settle(state.reservation);state.stage='downloaded';save(state);return;
   }
   if(!process.argv.includes('--wait'))return;
   await new Promise(r=>setTimeout(r,Math.min(60000,Math.max(1000,+arg('interval-ms','30000')))));
 }
}
if(process.argv[1]&&path.resolve(process.argv[1]).toLowerCase()===fileURLToPath(import.meta.url).toLowerCase())main().catch(e=>{console.error(e.message);process.exitCode=1;});
