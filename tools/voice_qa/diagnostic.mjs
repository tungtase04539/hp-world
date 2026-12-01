import {paidSttReservation,creditState} from './regen.mjs';
import {checkedFile,sha256,canonical,checkDeadline,thresholds,INVARIANTS} from './common.mjs';
export function mapTimedWords(words,timeline){
  const rows=timeline.rows.map(r=>({...r,words:[]}));
  for(const word of words){if(!Number.isFinite(word.start)||!Number.isFinite(word.end)||word.end<word.start)throw Error('Invalid diagnostic word timing');const midpoint=(word.start+word.end)/2,matches=rows.filter(r=>midpoint>=r.startSec&&midpoint<r.endSec);if(matches.length>1)throw Error('Overlapping diagnostic timeline');if(matches.length)matches[0].words.push(word);}
  return rows.map(r=>({lineId:r.lineId,take:r.take,audioSha256:r.audioSha256,words:r.words,text:r.words.map(w=>w.word).join(' ').trim(),diagnosticOnly:true}));
}
export async function runPaidDiagnostic(request,adapters,options){
  if(options.enabled!==true||options.orchestratorEnabled!==true)return {enabled:false,reason:'Paid diagnostic defaults OFF'};
  if(!request.importantUnresolved||request.localRecognizersResolved!==false)throw Error('Diagnostic requires important line unresolved by local recognizers');
  if(options.marginCredits!==options.scope.limitCredits||options.sharedMarginId!==options.scope.sharedMarginId)throw Error('Immutable diagnostic margin mismatch');
  checkDeadline(options.deadline);
  const reel=await checkedFile(options.root,request.reel.path,request.reel.sha256);
  await checkedFile(options.root,request.timeline.path,request.timeline.sha256);
  const timeline=await adapters.readTimeline(request.timeline.path);
  if(timeline.format!=='hp.v2.voice_diagnostic_timeline/1'||timeline.reelSha256!==request.reel.sha256||!Number.isFinite(timeline.durationSec)||timeline.durationSec<=0)throw Error('Immutable measured diagnostic timeline required');
  if(await adapters.measureReel(reel)!==timeline.durationSec)throw Error('Diagnostic reel measured duration differs');
  for(const row of timeline.rows)await checkedFile(options.root,row.path,row.audioSha256);
  const durable=await adapters.readState(),intents=await adapters.journal.read();
  const observed=[];for(const pair of request.observedReels||[]){const task=durable.taskFiles.find(t=>t.taskId===pair.taskId);if(!task?.inputSha256||!pair.reel||!pair.timeline)continue;const file=await checkedFile(options.root,pair.reel.path,pair.reel.sha256);await checkedFile(options.root,pair.timeline.path,pair.timeline.sha256);const mapping=await adapters.readTimeline(pair.timeline.path);if(mapping.reelSha256!==pair.reel.sha256||task.inputSha256!==pair.reel.sha256)throw Error('Observed STT price/input join mismatch');const durationSec=await adapters.measureReel(file);if(durationSec!==mapping.durationSec)throw Error('Observed reel duration/timeline mismatch');observed.push({taskId:task.taskId,inputSha256:task.inputSha256,durationSec,hashVerified:true,timelineHashVerified:true});}
  const pricing=paidSttReservation({spend:durable.spend,taskFiles:durable.taskFiles,reels:observed,reelSeconds:timeline.durationSec});
  if(!pricing.enabled)return pricing;
  const assetId='h2q_stt_'+request.reel.sha256;
  const prior=intents.find(r=>(r.type==='intent'||r.type==='diagnostic-intent')&&r.assetId===assetId);
  if(prior&&prior.timelineSha256!==request.timeline.sha256)throw Error('Diagnostic asset collision');
  const submission=await adapters.lookupSubmission(assetId);
  if(!prior&&submission)throw Error('Diagnostic submission lacks immutable intent; orchestrator reconcile');
  let taskId=submission?.taskId;
  if(prior&&!taskId)return {enabled:true,status:'PARTIAL: ambiguous diagnostic submission',assetId};
  if(!taskId){
    const active=Object.values(durable.state.reservations||{}),activeStt=active.filter(r=>r.kind==='stt');if(active.length>=INVARIANTS.maxAllTasks||activeStt.length>=INVARIANTS.maxSttTasks)throw Error('Client task slots full; diagnostic disabled');
    const credits=creditState(durable,{scope:options.scope,budget:options.budget,clamp:options.clamp,intents});
    if(pricing.estimate>credits.available)return {enabled:true,status:'PARTIAL: credit cap',assetId};
    const payload={file:reel,language:'vi',word_timestamps:true};
    await adapters.journal.append({type:'intent',kind:'stt',assetId,estimate:pricing.estimate,payloadSha256:sha256(canonical(payload)),reelSha256:request.reel.sha256,timelineSha256:request.timeline.sha256});
    await adapters.journal.append({type:'diagnostic-intent',assetId,reelSha256:request.reel.sha256,timelineSha256:request.timeline.sha256});
    try{const accepted=await adapters.create('stt',payload,{assetId,estimate:pricing.estimate,budget:options.budget,out:options.root+'/qa/diagnostic/'+assetId});taskId=accepted?.taskId;
      if(!taskId)return {enabled:true,status:'PARTIAL: ambiguous diagnostic submission',assetId};
      await adapters.journal.append({type:'ack',assetId,taskId,requestId:accepted.requestId});
    }catch(e){return {enabled:true,status:'PARTIAL: ambiguous diagnostic submission',assetId,error:e.message};}
  }
  checkDeadline(options.deadline);const result=await adapters.task(taskId,{wait:false});
  const updated=await adapters.readState();creditState(updated,{scope:options.scope,budget:options.budget,clamp:options.clamp,intents:await adapters.journal.read()});
  if(!Number.isFinite(updated.state.tasks[taskId]))throw Error('Unknown diagnostic price');
  if(updated.state.tasks[taskId]>pricing.estimate)throw Error('Diagnostic pricing overrun; stop');
  if(!['done','completed','success','succeeded','salvaged'].includes(result.status))return {enabled:true,status:'PARTIAL: diagnostic task pending/failed',assetId,taskId};
  const words=await adapters.readWords(result);
  const rows=mapTimedWords(words,timeline);await adapters.journal.append({type:'complete',kind:'stt',assetId,taskId,credits:updated.state.tasks[taskId],diagnosticOnly:true});
  return {enabled:true,status:'DIAGNOSTIC_ONLY',assetId,taskId,pricing,rows,thirdVoteAuthorized:false};
}
