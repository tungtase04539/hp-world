import {isDeepStrictEqual} from 'node:util';
import {safeId} from './takes.mjs';
import {canonical,sha256,thresholds,INVARIANTS,checkDeadline,outputPartition,checkedFile} from './common.mjs';
export const QA_ASSET=/^(?:h2_[0-9a-f]+-take[23]|h2q_stt_[0-9a-f]+)$/;
function finite(n,label){if(!Number.isFinite(n)||n<0)throw Error('Unknown/missing '+label);return n;}
export function creditState(durable,{scope,budget,clamp,intents=[]}={}){
  const {state,taskFiles}=durable;if(!state||!Array.isArray(taskFiles)||!scope)throw Error('Durable client state/task attribution/scope required');
  finite(state.cap,'cap');finite(state.spent,'spent');finite(budget,'explicit client budget');finite(clamp,'verified clamp');finite(scope.limitCredits,'scope limit');if(state.creationBlocked)throw Error('creationBlocked');
  const tasks=new Map(),assets=new Map();for(const f of taskFiles){if(!f?.taskId||!f.assetId)throw Error('Missing task attribution');if(tasks.has(f.taskId)&&canonical(tasks.get(f.taskId))!==canonical(f))throw Error('Duplicate task attribution');tasks.set(f.taskId,f);if(QA_ASSET.test(f.assetId)){if(assets.has(f.assetId)&&assets.get(f.assetId)!==f.taskId)throw Error('Ambiguous asset task identities');assets.set(f.assetId,f.taskId);}}
  let used=0,billed=0,reserved=0,globalReserved=0;const represented=new Set(),byTask=new Set();
  for(const [id,cost] of Object.entries(state.tasks||{})){finite(cost,'task cost');const f=tasks.get(id);if(!f)throw Error('Missing task file for billed task '+id);if(QA_ASSET.test(f.assetId)){used+=cost;billed+=cost;byTask.add(id);represented.add(f.assetId);if(f.requestId)represented.add(f.requestId);}}
  for(const [requestId,r] of Object.entries(state.reservations||{})){finite(r.estimate,'reservation');globalReserved+=r.estimate;if(!r.assetId)throw Error('Missing reservation attribution');if(QA_ASSET.test(r.assetId)){used+=r.estimate;reserved+=r.estimate;represented.add(requestId);represented.add(r.assetId);if(r.taskId)byTask.add(r.taskId);}}
  // Task() may already have reduced a reservation. Use the remaining value verbatim.
  const latest=new Map();for(const row of intents){if(row.type==='intent')latest.set(row.assetId,row);else if(['ack','complete','definite_rejection'].includes(row.type)){const old=latest.get(row.assetId);if(old)latest.set(row.assetId,{...old,...row,acknowledged:row.type!=='definite_rejection',closed:row.type==='complete'||row.type==='definite_rejection'});}}
  for(const row of latest.values()){
    if(!QA_ASSET.test(row.assetId))continue;if(represented.has(row.assetId)||represented.has(row.requestId)||byTask.has(row.taskId))continue;
    if(row.type==='complete'||row.acknowledged)throw Error('Acknowledged intent missing from durable client state');if(row.closed)continue;finite(row.estimate,'unacknowledged intent estimate');used+=row.estimate;reserved+=row.estimate;
  }
  for(const f of taskFiles.filter(f=>QA_ASSET.test(f.assetId))){if(!(f.taskId in (state.tasks||{}))&&!Object.values(state.reservations||{}).some(r=>r.taskId===f.taskId||r.assetId===f.assetId))throw Error('Task has unknown cost/reservation: '+f.assetId);}
  const globalFree=Math.min(state.cap,budget,clamp)-state.spent-globalReserved,marginFree=scope.limitCredits-used;return {used,billed,reserved,globalReserved,globalFree,marginFree,available:Math.min(globalFree,marginFree)};
}
export function lifetimeSlots(lineId,{snapshots=[],durable={},intents=[]}={}){
  const base=safeId(lineId),used=new Set();for(const snap of snapshots)for(const l of snap.lines||[])if(l.lineId===lineId)for(const t of l.takes||[])if(t.take===2||t.take===3)used.add(t.take);
  const rows=[...(durable.taskFiles||[]),...Object.values(durable.state?.reservations||{}),...intents];for(const r of rows){if(r.assetId===base+'-take2')used.add(2);if(r.assetId===base+'-take3')used.add(3);}return [...used].sort();
}
export function restoreCompletedTakes(takes,records,{owner={}}={}){
  const out=structuredClone(takes);
  for(const r of records.filter(r=>r.type==='complete'&&r.takeRecord)){
    const line=out.lines.find(l=>l.lineId===r.lineId);if(!line)throw Error('Completed journal line missing');
    const existing=line.takes.find(t=>t.take===r.takeRecord.take);
    if(existing&&!isDeepStrictEqual(existing,r.takeRecord))throw Error('Completed slot differs from snapshot');
    if(!existing)line.takes.push(structuredClone(r.takeRecord));
    const state=owner[line.lineId]||{};
    if(!state.locked&&state.verdict!=='đạt'&&state.verdict!=='bỏ'&&!(state.rejectedTakes||[]).includes(r.selectedTake))line.selectedTake=r.selectedTake;
  }
  return out;
}
export function planRegen(takes,qa,{openings=[],owner={},snapshots=[],durable={},intents=[]}={}){
  const rows=new Map((qa.rows||qa).map(r=>[r.lineId,r])),open=new Map(openings.map((o,i)=>[typeof o==='string'?o:o.lineId,i])),eligible=[],blocked=[];
  for(const l of takes.lines){const o=owner[l.lineId]||{},q=rows.get(l.lineId);if(o.locked||o.verdict==='đạt'||o.verdict==='bỏ')continue;if(o.verdict!=='thu lại'&&q?.status!=='HARD')continue;const used=lifetimeSlots(l.lineId,{snapshots:[takes,...snapshots],durable,intents});const take=[2,3].find(n=>!used.includes(n));if(!take){blocked.push({lineId:l.lineId,reason:'retakes exhausted',used});continue;}const priority=open.has(l.lineId)?0:({story:1,side:2,tasks:3,npc:4,so:5})[l.source];eligible.push({lineId:l.lineId,assetId:l.assetId+`-take${take}`,take,priority,openingOrder:open.get(l.lineId)??null,used,reason:o.verdict==='thu lại'?'owner':'HARD'});}
  eligible.sort((a,b)=>a.priority-b.priority||(a.priority===0?(a.openingOrder-b.openingOrder):0)||(a.lineId<b.lineId?-1:a.lineId>b.lineId?1:0));return {eligible,blocked};
}
export function retakePayload(line,{tagEvidence,approvedVoices,approvedModels}={}){
  if(!approvedVoices?.includes(line.voice_id)||!approvedModels?.includes(line.model_id)||/^(edge_|clone_)/.test(line.voice_id))throw Error('Voice/model outside H2 approved cast');const payload=structuredClone(line.request.payload);let tagRemoval;
  if(tagEvidence){const {removedTag,evidence,reason}=tagEvidence;if(!/^\[[^\[\]]+\]$/.test(removedTag||'')||!line.ttsText.includes(removedTag)||!evidence||!reason||!(evidence.ownerExplicit===true||evidence.consensus===true&&evidence.class==='spoken_tag'&&Number.isInteger(evidence.refStart)))throw Error('Unproven tag removal');payload.text=line.ttsText.replace(removedTag,'');tagRemoval={removedTag,originalTtsText:line.ttsText,submittedTtsText:payload.text,reason,evidence};}
  const expected=structuredClone(line.request.payload);if(tagRemoval)expected.text=tagRemoval.submittedTtsText;if(!isDeepStrictEqual(payload,expected))throw Error('Payload drift');return {payload,tagRemoval};
}
export function estimateTts(payload){const chars=[...payload.text].length;return {expected:Math.ceil(chars*thresholds.pricing.ttsPerCodePoint+thresholds.pricing.roundingCredits),reservation:chars*thresholds.pricing.reservationPerCodePoint+thresholds.pricing.reservationFixed};}
export function paidSttReservation({spend,taskFiles,reels,reelSeconds}){if(!Number.isFinite(reelSeconds)||reelSeconds<=0)throw Error('Measured reel seconds required');const prices=[];for(const r of spend||[]){if(r.type!=='stt')continue;const task=taskFiles.find(t=>t.taskId===r.task_id),reel=reels?.find(x=>x.taskId===r.task_id&&x.inputSha256===task?.inputSha256&&x.hashVerified===true&&x.timelineHashVerified===true);if(!reel||!Number.isFinite(reel.durationSec)||reel.durationSec<=0)continue;prices.push(finite(r.credit_cost,'observed STT price')/reel.durationSec);}if(!prices.length)return {enabled:false,reason:'No attributable measured STT price/duration pair'};return {enabled:true,estimate:Math.max(thresholds.pricing.sttClientMinimum,Math.ceil(thresholds.pricing.sttSafetyFactor*reelSeconds*Math.max(...prices))),highestCreditsPerSec:Math.max(...prices)};}
export async function regenFlagged(takes,qa,adapters,options={}){
  if(takes.mode!=='generated')throw Error('Real regeneration refuses dry input');if(!adapters.journal)throw Error('Durable journal required');if(!options.scope||options.marginCredits!==options.scope.limitCredits||options.sharedMarginId!==options.scope.sharedMarginId)throw Error('Immutable margin mismatch');
  const out=structuredClone(takes),results=[],unresolved=[],remaining=[];let intents=await adapters.journal.read();let durable=await adapters.readState();let status='COMPLETE';const owner=options.owner||{};
  // Resume every already-intended submission first. Even an ambiguous slot counts for life.
  const pending=new Map();for(const r of intents){if(r.type==='intent'&&/^h2_[0-9a-f]+-take[23]$/.test(r.assetId))pending.set(r.assetId,r);if(r.type==='complete'||r.type==='definite_rejection')pending.delete(r.assetId);}
  async function consume(line,candidate,submission,payload,tagRemoval){
    if(options.deadline)checkDeadline(options.deadline);const done=await adapters.task(submission.taskId,{wait:false});durable=await adapters.readState();creditState(durable,{...options,intents});
    if(['failed','error','cancelled','canceled'].includes(done.status)){
      const cost=durable.state.tasks?.[submission.taskId];if(!Number.isFinite(cost)||cost<0)throw Error('Unknown failed-task cost; stop');if(cost>candidate.estimate)throw Error('Pricing overrun; stop');
      unresolved.push({lineId:line.lineId,reason:'terminal failed take',assetId:candidate.assetId,taskId:submission.taskId});
      await adapters.journal.append({type:'complete',assetId:candidate.assetId,lineId:line.lineId,take:candidate.take,taskId:submission.taskId,credits:cost,failed:true,resolved:false,status:done.status});
      return true;
    }
    if(!['done','completed','success','succeeded','salvaged'].includes(done.status)||!done.files?.length){unresolved.push({lineId:line.lineId,reason:'task pending/incomplete output',assetId:candidate.assetId,taskId:submission.taskId});return false;}
    const cost=durable.state.tasks?.[submission.taskId];if(!Number.isFinite(cost)||cost<0)throw Error('Unknown cost; stop');if(cost>candidate.estimate)throw Error('Pricing overrun; stop');
    const prefix=`retakes/${line.assetId}/take${candidate.take}/`;const savedMaster=(await adapters.journal.read()).filter(r=>r.type==='mastered'&&r.assetId===candidate.assetId).at(-1);const m=savedMaster?.files||await adapters.master({line,take:candidate.take,submission:done,outputPrefix:prefix,mastering:takes.mastering,resume:true});
    for(const p of [m.raw,m.masters?.ogg,m.masters?.mp3])if(!p?.startsWith(prefix)||!outputPartition(p))throw Error('Master output escaped H2Q partition');
    if(options.root)for(const c of ['raw','ogg','mp3'])await checkedFile(options.root,c==='raw'?m.raw:m.masters[c],m.sha256[c]);if(!savedMaster)await adapters.journal.append({type:'mastered',assetId:candidate.assetId,lineId:line.lineId,take:candidate.take,files:m,masteringSha256:sha256(canonical(takes.mastering))});else if(savedMaster.masteringSha256!==sha256(canonical(takes.mastering)))throw Error('Mastering fingerprint drift');
    const take={take:candidate.take,assetId:candidate.assetId,taskId:submission.taskId,raw:m.raw,masters:m.masters,sha256:m.sha256,credits:cost,payloadSha256:sha256(canonical(payload)),...(tagRemoval?{tagRemoval}:{})};
    if(!line.takes.some(t=>t.take===take.take))line.takes.push(take);else if(!isDeepStrictEqual(line.takes.find(t=>t.take===take.take),take))throw Error('Retake slot already frozen');
    const reqa=await adapters.qa({...out,lines:[line]},{take:take.take,lineId:line.lineId});const row=(reqa.rows||[reqa]).find(r=>r.lineId===line.lineId);if(!row)throw Error('Fresh QA missing line');const prior=(qa.rows||qa).find(r=>r.lineId===line.lineId);const metrics=new Map([...(prior?.takes||[]),...(row.takes||[])].map(t=>[t.takeNumber,t]));const rejected=new Set(owner[line.lineId]?.rejectedTakes||[]);
    const rank={PASS:0,NEEDS_LISTEN:1,HARD:2};const candidates=line.takes.filter(t=>!rejected.has(t.take)).sort((a,b)=>(rank[metrics.get(a.take)?.status]??3)-(rank[metrics.get(b.take)?.status]??3)||a.take-b.take);if(candidates.length)line.selectedTake=candidates[0].take;
    const selected=metrics.get(line.selectedTake),resolved=selected?.status==='PASS'&&!rejected.has(line.selectedTake);if(!resolved)unresolved.push({lineId:line.lineId,reason:'no passing nonrejected take'});else for(let i=unresolved.length-1;i>=0;i--)if(unresolved[i].lineId===line.lineId)unresolved.splice(i,1);results.push({lineId:line.lineId,take:take.take,selectedTake:line.selectedTake,resolved,qa:row});await adapters.journal.append({type:'complete',assetId:candidate.assetId,lineId:line.lineId,take:take.take,taskId:submission.taskId,credits:cost,takeRecord:take,qa:row,resolved,selectedTake:line.selectedTake});return true;
  }
  // Completed journal records are also immutable snapshots for a lost run descriptor.
  for(const r of intents.filter(r=>r.type==='complete'&&r.takeRecord)){const l=out.lines.find(l=>l.lineId===r.lineId);if(l&&!l.takes.some(t=>t.take===r.takeRecord.take)){l.takes.push(structuredClone(r.takeRecord));if(!owner[l.lineId]?.locked)l.selectedTake=r.selectedTake;}}
  for(const candidate of pending.values()){
    const line=out.lines.find(l=>l.lineId===candidate.lineId);if(!line)throw Error('Journal line missing from generation');if(owner[line.lineId]?.locked||['đạt','bỏ'].includes(owner[line.lineId]?.verdict)){unresolved.push({lineId:line.lineId,reason:'preexisting submission on locked/text-problem line; orchestrator recovery required'});status='PARTIAL: owner lock on pending submission';continue;}if(options.deadline)checkDeadline(options.deadline);
    const submission=await adapters.lookupSubmission(candidate.assetId);if(!submission?.taskId){status='PARTIAL: ambiguous submission';unresolved.push({lineId:line.lineId,reason:'AMBIGUOUS intent; client recovery required',assetId:candidate.assetId});return {takes:out,status,results,unresolved,remaining:[line.lineId],used:creditState(durable,{...options,intents})};}
    if(!await consume(line,candidate,submission,candidate.payload,candidate.tagRemoval)){status='PARTIAL: pending task';return {takes:out,status,results,unresolved,remaining:[line.lineId]};}
  }
  for(;;){intents=await adapters.journal.read();durable=await adapters.readState();const plan=planRegen(out,qa,{...options,owner,snapshots:options.snapshots,durable,intents});unresolved.push(...plan.blocked.filter(b=>!unresolved.some(x=>x.lineId===b.lineId)));const doneIds=new Set(results.filter(r=>r.resolved).map(r=>r.lineId));for(const r of intents.filter(r=>r.type==='complete')){const l=out.lines.find(l=>l.lineId===r.lineId);if(l&&l.selectedTake===r.selectedTake&&!(owner[l.lineId]?.rejectedTakes||[]).includes(r.selectedTake)&&r.qa?.takes?.some(t=>t.takeNumber===r.selectedTake&&t.status==='PASS'))doneIds.add(l.lineId);}for(let i=unresolved.length-1;i>=0;i--)if(doneIds.has(unresolved[i].lineId))unresolved.splice(i,1);const candidate=plan.eligible.find(c=>!doneIds.has(c.lineId));if(!candidate)break;const line=out.lines.find(l=>l.lineId===candidate.lineId);if(options.deadline)checkDeadline(options.deadline);
    const {payload,tagRemoval}=retakePayload(line,{...options,tagEvidence:options.tagEvidence?.[line.lineId]});const estimate=estimateTts(payload);candidate.estimate=estimate.reservation;
    const credits=creditState(durable,{...options,intents});if(estimate.expected>credits.available||estimate.reservation>credits.available){status='PARTIAL: credit cap';remaining.push(...plan.eligible.filter(c=>!doneIds.has(c.lineId)).map(c=>c.lineId));break;}
    const prior=await adapters.lookupSubmission(candidate.assetId);if(prior)throw Error('Used slot discovered before intent; reconcile');const intent={type:'intent',...candidate,payload,tagRemoval,utc:new Date().toISOString()};await adapters.journal.append(intent);intents.push(intent);
    // The intent represents this reservation; do not run a second admission subtracting it again.
    let submission;try{submission=await adapters.create('tts',payload,{estimate:estimate.reservation,assetId:candidate.assetId,out:options.root?`${options.root}/retakes/${line.assetId}/take${candidate.take}/raw`:undefined,budget:options.budget});}catch(e){await adapters.journal.append({type:e.definiteRejection?'definite_rejection':'ambiguous',assetId:candidate.assetId,lineId:line.lineId,error:e.message});status=e.definiteRejection?'PARTIAL: creation rejected':'PARTIAL: ambiguous submission';remaining.push(line.lineId);break;}
    if(!submission?.taskId){status='PARTIAL: ambiguous submission';remaining.push(line.lineId);break;}
    await adapters.journal.append({type:'ack',assetId:candidate.assetId,lineId:line.lineId,take:candidate.take,taskId:submission.taskId,requestId:submission.requestId});
    if(!await consume(line,candidate,submission,payload,tagRemoval)){status='PARTIAL: pending task';remaining.push(line.lineId);break;}
    // A HARD line can consume its second remaining slot; stop after the shared lifetime limit.
  }
  if(unresolved.length&&status==='COMPLETE')status='PARTIAL: unresolved lines';return {takes:out,status,results,unresolved,remaining,used:creditState(await adapters.readState(),{...options,intents:await adapters.journal.read()})};
}
