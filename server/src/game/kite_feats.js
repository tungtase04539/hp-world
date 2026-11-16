// Owner KF1b. Only this producer verifies flight evidence; G16 grants Sổ state.
import {randomUUID,createHash} from 'node:crypto';
import fs from 'node:fs';
import {MODE} from '../../../js/shared/constants.js';
import {KITES,ownsGear} from '../../../js/shared/life2.js';
import {kiteSpotNear} from '../../../js/shared/kite_spots.js';
import {kiteSkyOk} from '../../../js/shared/kite.js';
import {collectibleProof} from '../../../js/shared/v2/collectibles/proof.js';
import {KITE_FEAT_IDS,KITE_MODEL_IDS} from '../../../js/shared/v2/collectibles/ids.js';
import {kiteUuid,kiteExact,kiteModelForItem,kiteEnvironment,validateKiteEnd,decodeKiteTrace,replayKiteFlight} from '../../../js/shared/v2/collectibles/kite_feats.js';

const loadRewards=()=>JSON.parse(fs.readFileSync(new URL('../../../content/v2/collectibles/kite_rewards.json',import.meta.url),'utf8'));
function validateKiteRewards(data){
  if(!kiteExact(data,['format','status','note','rows'])||data.format!=='nx201.kite-rewards/1'||data.status!=='PROPOSAL'||
    typeof data.note!=='string'||!Array.isArray(data.rows))throw Error('invalid_kite_rewards');
  const byFeat=new Map(),models=new Set();
  for(const row of data.rows){
    if(!kiteExact(row,['feat','reward'])||!KITE_FEAT_IDS.includes(row.feat)||!KITE_MODEL_IDS.includes(row.reward)||
      !row.reward.startsWith('so.dieu.dkx_')||byFeat.has(row.feat)||models.has(row.reward))throw Error('invalid_kite_rewards');
    byFeat.set(row.feat,row.reward);models.add(row.reward);
  }
  return byFeat;
}
const fail=(code,status=400)=>{throw Object.assign(Error(code),{code,status});};
const answer=data=>({ok:true,data});
const hash=body=>createHash('sha256').update(JSON.stringify(Object.keys(body).sort().map(key=>[key,body[key]]))).digest('hex');
const timeOf=row=>Number(row.t0);
const endOf=row=>new Date(row.ended_at).getTime();
const publicFlight=row=>({flightId:row.flight_id,requestId:row.request_id,spotId:row.spot_id,kiteItem:row.kite_item,modelId:row.model_id,
  anchor:{x:row.anchor_x,y:row.anchor_y,z:row.anchor_z},t0:timeOf(row),policyVersion:row.policy_version,environment:row.environment});

export function createKiteFeats({db,policy,catalog,position,environment,now=Date.now,so=()=>null,bus,activityIntervals=()=>[],rewards=loadRewards()}={}){
  if(policy?.version!==1||!catalog?.rows||typeof position!=='function'||typeof environment!=='function')throw Error('invalid_kite_context');
  const rewardByFeat=validateKiteRewards(rewards);
  const maxMs=policy.replay.maxDurationMs;
  const clock=()=>{const t=now();if(!Number.isSafeInteger(t)||t<0)fail('unavailable',503);return t;};
  async function lock(q,accountId){
    if(!kiteUuid(accountId))fail('not_eligible',403);
    const a=await q.one('SELECT status,age_band FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
    if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))fail('not_eligible',403);
  }
  function pose(accountId){
    const p=position(accountId);
    if(!p||![p.x,p.y,p.z,p.age].every(Number.isFinite)||p.age<0||p.age>2500||![MODE.WALK,MODE.SIT].includes(p.mode)||typeof p.sessionId!=='string'||!p.sessionId||p.sessionId.length>160)fail('position_unavailable',409);
    return p;
  }
  async function owned(q,accountId,item){
    const model=kiteModelForItem(catalog,item);
    if(!KITES.some(k=>k.id===item)||!model||!ownsGear(item,(await q.one('SELECT quantity FROM life2_items WHERE account_id=$1 AND item_id=$2',[accountId,item]))?.quantity??0))fail('gear_required',409);
    return model;
  }
  async function closeFailure(q,row,error,status=409,fingerprint=null,at=clock()){
    const verdict={error,status};
    await q.query('UPDATE v2_kf1_kite_flight SET ended_at=$2,verdict=$3,trace_hash=$4 WHERE flight_id=$1 AND ended_at IS NULL',
      [row.flight_id,new Date(at),verdict,fingerprint]);
    return {failure:verdict};
  }
  function result(row){
    if(row.verdict.error)return {failure:row.verdict};
    return answer({flightId:row.flight_id,...row.verdict});
  }
  const unwrap=r=>{if(r.failure)fail(r.failure.error,r.failure.status);return r;};
  async function confirmReward(q,provider,accountId,entryId,callbacks){
    const reward=rewardByFeat.get(entryId);if(!reward)return;
    // Read through the same account-locked transaction, including restart and
    // pre-existing Sổ confirmations. A confirmed model is never sent again.
    const current=await q.one('SELECT entry FROM v2_so_entry WHERE account_id=$1 AND entry_id=$2',[accountId,reward]);
    if(current?.entry?.state==='confirmed')return;
    const confirmed=await provider.confirm(accountId,reward,{kind:'model'},q);
    if(typeof confirmed?.afterCommit!=='function'||confirmed.state?.entries?.[reward]?.state!=='confirmed')fail('so_confirmation_failed',503);
    callbacks.push(confirmed.afterCommit);
  }
  async function begin(accountId,body){
    if(!kiteExact(body,['requestId','spotId','kiteItem'])||!kiteUuid(body.requestId)||typeof body.spotId!=='string'||body.spotId.length>80||typeof body.kiteItem!=='string'||body.kiteItem.length>80)fail('invalid_request');
    return unwrap(await db.tx(async q=>{
      await lock(q,accountId);const at=clock(),pos=pose(accountId);
      const old=await q.one('SELECT * FROM v2_kf1_kite_flight WHERE account_id=$1 AND request_id=$2',[accountId,body.requestId]);
      if(old){
        if(old.session_key!==pos.sessionId||old.spot_id!==body.spotId||old.kite_item!==body.kiteItem||old.ended_at)fail('idempotency_conflict',409);
        if(at-timeOf(old)>maxMs)return closeFailure(q,old,'flight_expired',409,null,at);
        return answer(publicFlight(old));
      }
      if(!kiteSpotNear(pos,body.spotId))fail('kite_field_required',409);
      const env=environment(at),trusted=kiteEnvironment(env.hour,env.weather);
      if(!kiteSkyOk(trusted.weather))fail('kite_weather_required',409);
      const modelId=await owned(q,accountId,body.kiteItem);
      const open=await q.one('SELECT * FROM v2_kf1_kite_flight WHERE account_id=$1 AND ended_at IS NULL',[accountId]);
      if(open){
        if(open.session_key===pos.sessionId&&at-timeOf(open)<=maxMs)fail('flight_open',409);
        await closeFailure(q,open,'flight_aborted',409,null,at);
      }
      const row=await q.one(`INSERT INTO v2_kf1_kite_flight(flight_id,account_id,request_id,session_key,spot_id,kite_item,model_id,anchor_x,anchor_y,anchor_z,t0,policy_version,environment)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [randomUUID(),accountId,body.requestId,pos.sessionId,body.spotId,body.kiteItem,modelId,pos.x,pos.y,pos.z,at,policy.version,trusted]);
      return answer(publicFlight(row));
    }));
  }
  async function peers(q,row,until){
    const rows=(await q.query('SELECT * FROM v2_kf1_kite_flight WHERE spot_id=$1 AND account_id<>$2 AND t0<$3 AND t0>=$4',
      [row.spot_id,row.account_id,until,timeOf(row)-maxMs])).rows;
    const spans=[];
    for(const peer of rows){
      const from=Math.max(timeOf(row),timeOf(peer)),to=Math.min(until,timeOf(peer)+maxMs,peer.ended_at?endOf(peer):until);
      if(to<=from)continue;
      const activity=activityIntervals(peer.account_id,from,to,peer.session_key);
      for(const span of activity??[]){
        const fromMs=Math.max(from,span.fromMs),toMs=Math.min(to,span.toMs);
        if(Number.isSafeInteger(fromMs)&&Number.isSafeInteger(toMs)&&toMs>fromMs)spans.push({accountId:peer.account_id,spotId:peer.spot_id,anchor:{x:peer.anchor_x,z:peer.anchor_z},fromMs,toMs});
      }
    }
    return spans;
  }
  async function end(accountId,body){
    // Bounds, account and ownership precede base64 decoding and simulation.
    if(!body||!kiteUuid(body.flightId)||JSON.stringify(body).length>policy.replay.maxBodyBytes)fail('invalid_request');
    const callbacks=[],facts=[];
    const committed=await db.tx(async q=>{
      await lock(q,accountId);
      const row=await q.one('SELECT * FROM v2_kf1_kite_flight WHERE account_id=$1 AND flight_id=$2 FOR UPDATE',[accountId,body.flightId]);
      if(!row)fail('not_found',404);
      const fingerprint=hash(body);
      const at=clock();
      let pos;
      try{pos=pose(accountId);}catch(e){if(row.ended_at)throw e;return closeFailure(q,row,e.code||'position_unavailable',e.status||409,fingerprint,at);}
      if(row.session_key!==pos.sessionId){if(row.ended_at)fail('session_mismatch',409);return closeFailure(q,row,'session_mismatch',409,fingerprint,at);}
      if(row.ended_at){if(!validateKiteEnd(body)||row.trace_hash!==fingerprint)fail('idempotency_conflict',409);return result(row);}
      const elapsed=at-timeOf(row);
      if(!validateKiteEnd(body))return closeFailure(q,row,'invalid_trace',400,fingerprint,at);
      if(elapsed<0||elapsed>maxMs+Math.max(policy.replay.elapsedToleranceFloorMs,maxMs*policy.replay.elapsedToleranceRatio)||
        Math.abs(elapsed-body.sampleCount*50)>Math.max(policy.replay.elapsedToleranceFloorMs,elapsed*policy.replay.elapsedToleranceRatio))return closeFailure(q,row,'elapsed_mismatch',409,fingerprint,at);
      if(body.reason==='abort')return closeFailure(q,row,'flight_aborted',409,fingerprint,at);
      let model;
      try{model=await owned(q,accountId,row.kite_item);}catch(e){return closeFailure(q,row,e.code||'gear_required',e.status||409,fingerprint,at);}
      if(model!==row.model_id)return closeFailure(q,row,'model_mismatch',409,fingerprint,at);
      let inputs,verdict;
      try{inputs=decodeKiteTrace(body.packed,body.sampleCount);}catch{return closeFailure(q,row,'invalid_trace',400,fingerprint,at);}
      const qualifiedModels=(await q.query('SELECT model_id FROM v2_kf1_kite_model WHERE account_id=$1',[accountId])).rows.map(r=>r.model_id);
      const flight={...publicFlight(row),accountId};
      const peerIntervals=await peers(q,row,Math.min(at,timeOf(row)+body.sampleCount*50));
      try{verdict=replayKiteFlight(policy,flight,inputs,{qualifiedModels,peerIntervals,reason:body.reason});}
      catch{return closeFailure(q,row,'invalid_replay',409,fingerprint,at);}
      // Even a pending provider writes a single durable fact, not a future
      // subscriber grant. Reconciliation below never repeats the KF1 event.
      const provider=so();
      for(const entryId of verdict.ids){
        const inserted=await q.one('INSERT INTO v2_kf1_kite_feat(account_id,entry_id,flight_id,earned_at,so_pending) VALUES($1,$2,$3,$4,true) ON CONFLICT DO NOTHING RETURNING entry_id',
          [accountId,entryId,row.flight_id,at]);
        if(!inserted)continue;
        if(provider?.confirm){
          const confirmed=await provider.confirm(accountId,entryId,collectibleProof(entryId,{lane:'server'}),q);
          if(typeof confirmed?.afterCommit!=='function'||confirmed.state?.entries?.[entryId]?.state!=='confirmed')fail('so_confirmation_failed',503);
          callbacks.push(confirmed.afterCommit);
          await confirmReward(q,provider,accountId,entryId,callbacks);
          await q.query('UPDATE v2_kf1_kite_feat SET so_pending=false WHERE account_id=$1 AND entry_id=$2',[accountId,entryId]);
        }
        facts.push({accountId,entryId,flightId:row.flight_id});
      }
      if(verdict.qualifiedModel)await q.query('INSERT INTO v2_kf1_kite_model(account_id,model_id,first_flight) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[accountId,verdict.qualifiedModel,row.flight_id]);
      await q.query('UPDATE v2_kf1_kite_flight SET ended_at=$2,trace_hash=$3,verdict=$4 WHERE flight_id=$1',
        [row.flight_id,new Date(Math.min(at,timeOf(row)+body.sampleCount*50)),fingerprint,verdict]);
      return answer({flightId:row.flight_id,...verdict});
    });
    // All Sổ invalidations first, then all producer facts. Nothing escapes rollback.
    for(const afterCommit of callbacks)afterCommit();
    for(const fact of facts)bus?.emit('v2.kite.feat',fact);
    return unwrap(committed);
  }
  async function state(accountId){
    const callbacks=[];
    const data=await db.tx(async q=>{
      await lock(q,accountId);const provider=so();
      const rows=(await q.query('SELECT entry_id,flight_id,earned_at,so_pending FROM v2_kf1_kite_feat WHERE account_id=$1 ORDER BY entry_id',[accountId])).rows;
      if(provider?.confirm)for(const row of rows){
        if(row.so_pending){
          const confirmed=await provider.confirm(accountId,row.entry_id,collectibleProof(row.entry_id,{lane:'server'}),q);
          if(typeof confirmed?.afterCommit!=='function'||confirmed.state?.entries?.[row.entry_id]?.state!=='confirmed')fail('so_confirmation_failed',503);
          callbacks.push(confirmed.afterCommit);row.so_pending=false;
          await q.query('UPDATE v2_kf1_kite_feat SET so_pending=false WHERE account_id=$1 AND entry_id=$2',[accountId,row.entry_id]);
        }
        await confirmReward(q,provider,accountId,row.entry_id,callbacks);
      }
      return {feats:rows.map(r=>({entryId:r.entry_id,flightId:r.flight_id,earnedAt:Number(r.earned_at),soPending:r.so_pending})),
        models:(await q.query('SELECT model_id FROM v2_kf1_kite_model WHERE account_id=$1 ORDER BY model_id',[accountId])).rows.map(r=>r.model_id)};
    });
    for(const afterCommit of callbacks)afterCommit();return answer(data);
  }
  async function abortSession(accountId,sessionId){
    return db.tx(async q=>{
      const a=await q.one('SELECT status FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);if(!a||a.status==='deleted')return;
      const row=await q.one('SELECT * FROM v2_kf1_kite_flight WHERE account_id=$1 AND session_key=$2 AND ended_at IS NULL',[accountId,sessionId]);
      if(row)await closeFailure(q,row,'flight_aborted');
    });
  }
  return Object.freeze({begin,end,state,abortSession});
}
