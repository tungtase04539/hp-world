// Only the CLI can create a client, and only after explicit batch approval.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const RECOVER='Uncertain creation: wait >=60 seconds, list recent tasks and adopt the matching task with client.recover(reservation, taskId); never re-POST.';
const uncertainClients=new WeakSet();
const batchName=batch=>typeof batch==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(batch);
function approved(gateLog,batch){
  if(!batchName(batch)||typeof gateLog!=='string')return false;
  // Required token: OWNER_APPROVED NPCM-<batch>, at the start of its own line.
  // End-of-line or whitespace separates optional reviewer notes from the batch.
  const token='OWNER_APPROVED NPCM-'+batch;
  return gateLog.split(/\r?\n/).some(line=>line===token||line.startsWith(token+' ')||line.startsWith(token+'\t'));
}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function localState(client){return typeof client.state==='function'?client.state():{uncertain:[]};}
function resolveExisting(target){
  const absolute=path.resolve(target);let ancestor=absolute;const tail=[];
  while(!fs.existsSync(ancestor)){const parent=path.dirname(ancestor);if(parent===ancestor)throw Error('Cannot resolve ledger path');tail.unshift(path.basename(ancestor));ancestor=parent;}
  return path.join(fs.realpathSync(ancestor),...tail);
}
async function panelData(plan){
  const {decodePNG}=await import('./png.mjs');
  const images=new Map();
  for(const body of plan.bodies)for(const p of body.panels){
    const bytes=fs.readFileSync(p.file);
    if(sha(bytes)!==p.sha256)throw Error('Panel sha256 mismatch');
    const decoded=decodePNG(bytes);
    if(decoded.width!==decoded.height)throw Error('Expected square individual panels, never a whole sheet');
    images.set(p.file,'data:image/png;base64,'+bytes.toString('base64'));
  }
  return images;
}

export async function runPlan(plan,{client,gateLog,batch}={}){
  if(!approved(gateLog,batch))return {exitCode:3,error:'Missing exact owner approval for this batch',steps:[]};
  const steps=[];
  try{
    if(plan?.batch!==batch)throw Error('Plan batch does not match approval');
    const {validatePlan}=await import('./plan.mjs');validatePlan(plan);
    if(plan.estimate>600)throw Error('Batch exceeds client 600 credit run cap; split into separate batch roots');
    // Read and hash all panels before the first paid operation.
    const images=await panelData(plan);
    if(typeof client==='function')client=await client();
    if(!client||typeof client.createTask!=='function'||typeof client.waitTask!=='function')throw Error('An injected Meshy client is required');
    if(uncertainClients.has(client)||localState(client).uncertain?.length)return {exitCode:4,error:RECOVER,steps};
    const {sanitizeParams}=await import('../ai/meshy.mjs');
    const {provenanceParams}=await import('./provenance.mjs');
    for(const body of plan.bodies){
      let previous;
      for(const step of body.steps){
        if(localState(client).uncertain?.length)return {exitCode:4,error:RECOVER,steps};
        const tag=`npcm_${batch}_${body.id}_${step.step}`;
        if(tag.length>150)throw Error('Task tag is too long');
        const params=structuredClone(step.params);
        if(step.step==='generate'){
          params.image_urls=params.image_urls.map(file=>images.get(file));
          params.texture_image_urls=params.texture_image_urls.map(file=>images.get(file));
        }else params.input_task_id=previous;
        sanitizeParams(params);
        const receipt={body:body.id,step:step.step,tag,endpoint:step.endpoint,params:provenanceParams(params),estimate:step.estimate};
        let handle;
        try{
          handle=await client.createTask(step.endpoint,params,{tag,maxCredits:step.estimate,runCap:Math.min(600,plan.cap)});
        }catch(e){
          const uncertain=e.network||e.status>=500||e.status===408||/uncertain|transport|timeout|no task id/i.test(e.message??'')||localState(client).uncertain?.length;
          steps.push({...receipt,status:uncertain?'uncertain':'rejected'});
          if(uncertain){uncertainClients.add(client);return {exitCode:4,error:RECOVER,steps};}
          return {exitCode:2,error:'Task creation refused: '+e.message,steps};
        }
        if(!handle?.id){uncertainClients.add(client);steps.push({...receipt,status:'uncertain'});return {exitCode:4,error:RECOVER,steps};}
        receipt.taskId=handle.id;
        let task;
        try{
          // makeClient.waitTask downloads every result URL before it resolves.
          task=await client.waitTask(handle);
          if(task.status!=='SUCCEEDED')throw Error('Task did not succeed');
          const files=Array.isArray(task.files)?task.files:await client.downloadTask(task,{tag,id:handle.id});
          if(!files.length)throw Error('Task has no downloaded outputs');
          steps.push({...receipt,status:'SUCCEEDED',consumed:Number.isFinite(task.consumed_credits)?task.consumed_credits:step.estimate,files});
          previous=handle.id;
        }catch{
          steps.push({...receipt,status:'resume-read'});
          return {exitCode:2,error:'Resume this task by its saved tag/handle and download its outputs before continuing; never repeat POST',steps};
        }
      }
    }
    return {exitCode:0,steps};
  }catch(e){return {exitCode:2,error:e.message,steps};}
}

export async function runCli(args,{clientFactory}={}){
  let root;
  try{
    const required=['--plan','--batch','--gate-log','--root','--shared-ledger'],options={};
    if(args[0]!=='run'||args.length!==11)throw Error('Usage: run.mjs run --plan file --batch name --gate-log file --root batch-ledger-directory --shared-ledger file');
    for(let i=1;i<args.length;i+=2){if(!required.includes(args[i])||options[args[i]]!==undefined||!args[i+1]||args[i+1].startsWith('--'))throw Error('All five explicit CLI options are required');options[args[i]]=args[i+1];}
    if(!required.every(k=>options[k])||!batchName(options['--batch']))throw Error('All five explicit CLI options and a valid batch are required');
    let gateLog;try{gateLog=fs.readFileSync(options['--gate-log'],'utf8');}catch{return {exitCode:3,error:'Missing owner approval gate log',steps:[]};}
    const batch=options['--batch'];
    if(!approved(gateLog,batch))return {exitCode:3,error:'Missing exact owner approval for this batch',steps:[]};
    root=resolveExisting(options['--root']);
    const sharedFile=fs.realpathSync(options['--shared-ledger']);
    if(root===path.dirname(sharedFile)||resolveExisting(path.join(root,'spend.jsonl'))===sharedFile)throw Error('Batch root must differ from the shared ledger directory');
    // No default client import/construction or key read precedes the gate.
    const {ledgerState,makeClient}=await import('../ai/meshy.mjs');
    const shared=fs.readFileSync(sharedFile,'utf8').split(/\r?\n/).filter(line=>line.trim()).map(line=>JSON.parse(line));
    if(ledgerState(shared).uncertain.length)return {exitCode:5,error:'Shared ledger is uncertain: list and adopt before running any batch',steps:[]};
    const localLedger=path.join(root,'spend.jsonl');
    if(fs.existsSync(localLedger)){
      const rows=fs.readFileSync(localLedger,'utf8').split(/\r?\n/).filter(line=>line.trim()).map(line=>JSON.parse(line));
      if(ledgerState(rows).uncertain.length)return {exitCode:4,error:RECOVER,steps:[]};
    }
    const plan=JSON.parse(fs.readFileSync(options['--plan'],'utf8'));
    const result=await runPlan(plan,{client:()=> (clientFactory??makeClient)({root}),gateLog,batch});
    // The shared ledger is exclusively a read-only admission input.
    if(result.steps.length){fs.mkdirSync(root,{recursive:true});const file=path.join(root,'npcm-run.json'),part=file+'.'+randomUUID()+'.part';fs.writeFileSync(part,JSON.stringify({schema:'npcm-run/1',batch,...result},null,2)+'\n',{flag:'wx'});fs.renameSync(part,file);}
    return result;
  }catch(e){return {exitCode:2,error:e.message,steps:[]};}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=await runCli(process.argv.slice(2));
  console.log(JSON.stringify(result));process.exitCode=result.exitCode;
}
