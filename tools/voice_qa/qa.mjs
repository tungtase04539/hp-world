import { randomUUID } from 'node:crypto';
import { validateTakes } from './takes.mjs';
import { analyzePcm,buildRateBaselines } from './signal.mjs';
import { scoreText,textConsensus } from './text.mjs';
import { thresholds as defaults,thresholdHash,canonical,sha256,checkedFile,checkDeadline } from './common.mjs';
export function recognitionKey(request,identity){return sha256(canonical({lineId:request.lineId,take:request.take,audioSha256:request.audioSha256,identity}));}
function validIdentity(x){return x&&typeof x.model==='string'&&/^[a-f0-9]{64}$/.test(x.modelSha256||'')&&x.device&&x.computeType&&x.settings;}
export async function runQa(takes,adapters,options={}){
  const validation=validateTakes(takes,options);if(!validation.ok||takes.mode!=='generated')throw Error('Generated takes required: '+JSON.stringify(validation.errors));
  const thresholds=options.thresholds||defaults,rows=[],all=[],seenPcm=new Map(),thash=sha256(canonical(thresholds));const identities=adapters.identities||{};
  const independent=validIdentity(identities.primary)&&validIdentity(identities.secondary)&&identities.primary.model!==identities.secondary.model&&identities.primary.modelSha256!==identities.secondary.modelSha256;
  const journal=adapters.journal,prior=journal?await journal.read():[],cache=new Map(prior.filter(r=>r.type==='stt'&&r.result?.ok===true&&r.key).map(r=>[r.key,r.result]));
  const derivedFingerprint=sha256(canonical({script:takes.script,mastering:takes.mastering,thresholdHash:thash,run:options.runFingerprint||null}));
  async function recognize(which,item){const identity=identities[which];const req={requestId:randomUUID(),lineId:item.line.lineId,take:item.take.take,audioSha256:item.take.sha256.ogg,audioFile:item.oggFile};const key=recognitionKey(req,identity);let result=cache.get(key);
    if(!result){try{if(options.deadline)checkDeadline(options.deadline);result=await adapters.recognize(which,req);}catch(e){result={ok:false,error:{code:'worker_error',message:e.message}};}if(!result||result.audioSha256&&result.audioSha256!==req.audioSha256||result.lineId&&result.lineId!==req.lineId||result.take&&result.take!==req.take)result={ok:false,error:{code:'identity_mismatch'}};
      if(journal)await journal.append({type:'stt',key,identity,lineId:req.lineId,take:req.take,audioSha256:req.audioSha256,result});if(result.ok)cache.set(key,result);}
    const record={identity,result,cacheKey:key};if(result.ok&&typeof result.text==='string'){
      const rms=item.signal.ogg?.metrics.rms;if(Number(result.no_speech_prob)>=thresholds.text.noSpeechProb&&rms!==undefined&&rms<thresholds.text.hallucinationRms)record.failure='STT_FAILURE: near-silent hallucination';else record.score=scoreText(item.line.ttsText,result.text,{nl_intentional:item.line.nl_intentional,thresholds});
    }else record.failure='STT_FAILURE: missing/failed transcript';return record;
  }
  let primaryStartError=null;
  try{
    try{await adapters.start?.('primary');}catch(e){primaryStartError=e.message;}
    for(const line of takes.lines){const row={lineId:line.lineId,source:line.source,voiceRole:line.voiceRole,selectedTake:line.selectedTake,thresholdHash:thash,derivedFingerprint,takes:[],reasons:[],status:'NEEDS_LISTEN',unresolved:true};rows.push(row);
      for(const take of line.takes){const item={line,take,row,signal:{},recognizers:{},reasons:[],history:[]};row.takes.push(item);all.push(item);
        for(const codec of ['ogg','mp3']){try{if(options.deadline)checkDeadline(options.deadline);const f=options.root?await checkedFile(options.root,take.masters[codec],take.sha256[codec]):take.masters[codec];if(codec==='ogg')item.oggFile=f;const pcm=await adapters.decode(f,{codec,sha256:take.sha256[codec]});item.signal[codec]=analyzePcm(pcm.samples,{sampleRate:pcm.sampleRate,line:{...line,targetLufs:takes.mastering.targetLufs},thresholds});item.reasons.push(...item.signal[codec].reasons.map(r=>({...r,codec})));}catch(e){item.signal[codec]={error:e.message};item.reasons.push({code:e.message.startsWith('PARTIAL:')?'pending':'decode_failure',severity:e.message.startsWith('PARTIAL:')?'SOFT':'HARD',codec,metric:e.message});}}
        if(primaryStartError)item.recognizers.primary={identity:identities.primary,failure:'STT_FAILURE: '+primaryStartError};else if(item.oggFile)item.recognizers.primary=await recognize('primary',item);else item.recognizers.primary={identity:identities.primary,failure:'STT_FAILURE: canonical audio unavailable'};
        const primary=item.recognizers.primary;if(primary.score?.deviations.length)item.history.push({stage:'primary',status:'SOFT',deviations:primary.score.deviations});
        for(const codec of ['ogg','mp3'])if(item.signal[codec]?.metrics?.pcmSha256){const h=codec+':'+item.signal[codec].metrics.pcmSha256;if(seenPcm.has(h)&&seenPcm.get(h).line.lineId!==line.lineId){const other=seenPcm.get(h);item.reasons.push({code:'identical_pcm',codec,severity:'HARD',otherLineId:other.line.lineId});other.reasons.push({code:'identical_pcm',codec,severity:'HARD',otherLineId:line.lineId});}else seenPcm.set(h,item);}
      }
    }
  }finally{await adapters.stop?.('primary');}
  // Freeze rate baselines once, from the selected take of this complete run, before decisions.
  const baselines=options.baselines||buildRateBaselines(all.filter(x=>x.take.take===x.line.selectedTake).map(x=>({key:x.line.voice_id,charsPerSec:x.signal.ogg?.metrics?.charsPerSec})),{thresholds});
  const soft=all.filter(x=>x.recognizers.primary.score?.status==='SOFT');
  let secondaryStartError=null;try{if(soft.length&&independent)try{await adapters.start?.('secondary');}catch(e){secondaryStartError=e.message;}for(const item of soft){if(secondaryStartError)item.recognizers.secondary={identity:identities.secondary,failure:'STT_FAILURE: '+secondaryStartError};else if(independent)item.recognizers.secondary=await recognize('secondary',item);else item.recognizers.secondary={identity:identities.secondary,failure:'STT_FAILURE: distinct validated model sizes required'};}}
  finally{await adapters.stop?.('secondary');}
  for(const item of all){for(const codec of ['ogg','mp3']){const m=item.signal[codec]?.metrics;if(!m)continue;const b=baselines[item.line.voice_id];m.rateBaseline=b||null;m.baselineState=b?.status||'missing';if(b?.status==='ready'&&Number.isFinite(m.charsPerSec)){const t=thresholds.signal,width=Math.max(b.mad*t.rateMadScale*t.rateMadMultiples,b.median*t.rateMinRelativeWidth);if(Math.abs(m.charsPerSec-b.median)>width)item.reasons.push({code:'rate_outlier',severity:'HARD',codec,metric:{charsPerSec:m.charsPerSec,median:b.median,width}});}}
    const p=item.recognizers.primary,s=item.recognizers.secondary;
    if(p.score?.status==='SOFT'){const consensus=textConsensus(p.score,s?.score);if(consensus.length)item.reasons.push(...consensus.map(d=>({code:d.class,severity:'HARD',...d})));if(!s?.score||consensus.length===0||p.score.deviations.some(d=>!consensus.some(c=>c.class===d.class&&c.refStart===d.refStart&&c.refEnd===d.refEnd)))item.reasons.push({code:'text_disagreement',severity:'SOFT',metric:{primary:p.score.deviations,secondary:s?.score?.deviations||null}});}
    if(p.failure||s?.failure||p.score?.status==='NEEDS_LISTEN')item.reasons.push({code:'STT_FAILURE',severity:'SOFT',metric:p.failure||s?.failure||'undecidable alignment'});
    item.status=item.reasons.some(r=>r.severity==='HARD')?'HARD':item.reasons.some(r=>r.severity==='SOFT')?'NEEDS_LISTEN':'PASS';item.unresolved=item.status!=='PASS';delete item.line;delete item.row;delete item.oggFile;item.takeNumber=item.take.take;delete item.take;
  }
  for(const row of rows){const selected=row.takes.find(t=>t.takeNumber===row.selectedTake);row.status=selected?.status||'NEEDS_LISTEN';row.unresolved=row.status!=='PASS';row.reasons=selected?.reasons||[{code:'missing_take',severity:'SOFT'}];}
  return {format:'hp.v2.voice_qa/1',thresholdHash:thash,derivedFingerprint,baselines,rows,pending:rows.filter(r=>r.unresolved).map(r=>r.lineId),recognizers:identities};
}
