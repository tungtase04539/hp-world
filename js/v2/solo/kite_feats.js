import {KITES,ownsGear} from '../../shared/life2.js';
// Owner KF1b. The active G16 service and G20 store are injected, never created here.
import REWARDS from '../../../content/v2/collectibles/kite_rewards.json' with {type:'json'};
import {kiteSpotNear} from '../../shared/kite_spots.js';
import {kiteSkyOk} from '../../shared/kite.js';
import {collectibleProof} from '../../shared/v2/collectibles/proof.js';
import {KITE_FEAT_IDS,KITE_MODEL_IDS} from '../../shared/v2/collectibles/ids.js';
import {kiteExact,kiteUuid,kiteModelForItem,kiteEnvironment,validateKiteEnd,decodeKiteTrace,replayKiteFlight} from '../../shared/v2/collectibles/kite_feats.js';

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
const KEY='hp3d.v2.kf1.kite.v1',SO_KEY='hp3d.v2.so.v1';
const ok=data=>({ok:true,data}),bad=(error,status=409)=>({ok:false,error,status});
const clone=v=>structuredClone(v);
const empty=()=>({flights:{},feats:{},models:{}});
const fingerprint=async body=>{
  const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(Object.keys(body).sort().map(key=>[key,body[key]]))));
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
};

export function createSoloKiteFeats({store,accountId,policy,catalog,so,now=Date.now,position,environment,owned,isCurrent=()=>true,signal,rewards=REWARDS}={}){
  const rewardByFeat=validateKiteRewards(rewards);
  let disposed=false;
  const alive=()=>!disposed&&!signal?.aborted&&isCurrent();
  const persistent=()=>{try{return store.status().persistent===true;}catch{return false;}};
  const root=tx=>{
    const data=tx.get(KEY)??{version:1,accounts:{}};
    if(data.version!==1||!data.accounts)throw Error('invalid_kite_store');
    if(!Object.hasOwn(data.accounts,accountId))Object.defineProperty(data.accounts,accountId,{value:empty(),writable:true,enumerable:true,configurable:true});
    return {data,state:data.accounts[accountId]};
  };
  const provider=()=>{
    const service=typeof so==='function'?so():so;
    return service?.current?.()&&service.status==='ready'&&service.online===false&&service.backend?.store===store&&
      service.identityKey==='solo:'+accountId?service:null;
  };
  const atom=fn=>{
    if(!alive()||!persistent())return bad('unavailable',503);
    try{
      const result=store.tx(tx=>{
        if(!alive()||!persistent())throw Error('unavailable');
        const r=root(tx),out=fn(tx,r.state);tx.set(KEY,r.data);return out;
      });
      return alive()&&persistent()?result:bad('unavailable',503);
    }catch{return bad('unavailable',503);}
  };
  function stageConfirmation(tx,service,entryId,proof,results){
    // G16 async confirm executes its nested tx synchronously before returning
    // its Promise. The OUTER callback must never await or return that Promise.
    const promise=service.backend.confirm(entryId,proof);
    results.push(Promise.resolve(promise));
    const entry=tx.get(SO_KEY)?.accounts?.[accountId]?.entries?.[entryId];
    if(entry?.state!=='confirmed')throw Error('so_confirmation_failed');
  }
  function confirmRewardStaged(tx,service,entryId,at,results){
    const reward=rewardByFeat.get(entryId);if(!reward)return;
    if(tx.get(SO_KEY)?.accounts?.[accountId]?.entries?.[reward]?.state==='confirmed')return;
    stageConfirmation(tx,service,reward,{kind:'model',serverConfirmed:true,atMs:at},results);
  }
  function confirmStaged(tx,service,ids,at,results){
    for(const entryId of ids){
      stageConfirmation(tx,service,entryId,collectibleProof(entryId,{lane:'solo',atMs:at}),results);
      confirmRewardStaged(tx,service,entryId,at,results);
    }
  }
  async function begin(body){
    if(!kiteExact(body,['requestId','spotId','kiteItem'])||!kiteUuid(body.requestId))return bad('invalid_request',400);
    return atom((tx,state)=>{
      const at=now(),pos=position?.(),model=kiteModelForItem(catalog,body.kiteItem),count=Number(owned?.(body.kiteItem));
      if(!Number.isSafeInteger(at)||at<0||!pos||![pos.x,pos.y,pos.z].every(Number.isFinite)||!kiteSpotNear(pos,body.spotId))return bad('position_unavailable');
      const previous=Object.values(state.flights).find(f=>f.requestId===body.requestId);
      if(previous){
        if(previous.spotId!==body.spotId||previous.kiteItem!==body.kiteItem||previous.ended)return bad('idempotency_conflict');
        if(at-previous.t0>policy.replay.maxDurationMs){previous.ended=true;previous.result=bad('flight_expired');return previous.result;}
        return ok(clone(previous.flight));
      }
      if(!model||!KITES.some(row=>row.id===body.kiteItem)||!ownsGear(body.kiteItem,count))return bad('gear_required');
      const env=environment?.(at),trusted=kiteEnvironment(env.hour,env.weather);
      if(!kiteSkyOk(trusted.weather))return bad('kite_weather_required');
      for(const f of Object.values(state.flights))if(!f.ended){f.ended=true;f.result=bad('flight_aborted');}
      const flight={flightId:globalThis.crypto.randomUUID(),requestId:body.requestId,spotId:body.spotId,kiteItem:body.kiteItem,modelId:model,
        anchor:{x:pos.x,y:pos.y,z:pos.z},t0:at,policyVersion:policy.version,environment:trusted};
      state.flights[flight.flightId]={...flight,flight,ended:false};return ok(flight);
    });
  }
  async function end(body){
    if(!body||!kiteUuid(body.flightId)||JSON.stringify(body).length>40960)return bad('invalid_trace',400);
    if(!alive()||!persistent())return bad('unavailable',503);
    const hash=await fingerprint(body);if(!alive())return bad('unavailable',503);
    const results=[],service=provider();
    const result=atom((tx,state)=>{
      const f=state.flights[body.flightId];if(!f)return bad('not_found',404);
      if(f.ended)return f.hash===hash?clone(f.result):bad('idempotency_conflict');
      const at=now(),elapsed=at-f.t0;
      const close=result=>{f.ended=true;f.hash=hash;f.result=result;return result;};
      if(!validateKiteEnd(body))return close(bad('invalid_trace',400));
      if(body.reason==='abort')return close(bad('flight_aborted'));
      if(elapsed<0||elapsed>630000||Math.abs(elapsed-body.sampleCount*50)>Math.max(2000,elapsed*.05))return close(bad('elapsed_mismatch'));
      const count=Number(owned?.(f.kiteItem));
      if(!KITES.some(row=>row.id===f.kiteItem)||!ownsGear(f.kiteItem,count)||kiteModelForItem(catalog,f.kiteItem)!==f.modelId)return close(bad('gear_required'));
      let verdict;
      try{verdict=replayKiteFlight(policy,{...f.flight,accountId},decodeKiteTrace(body.packed,body.sampleCount),{qualifiedModels:Object.keys(state.models),reason:body.reason});}
      catch{return close(bad('invalid_replay',400));}
      const ids=verdict.ids.filter(id=>!state.feats[id]);
      if(service)confirmStaged(tx,service,ids,at,results);
      // Producer receipt/model writes only follow the staged G16 assertion.
      for(const entryId of ids)state.feats[entryId]={entryId,flightId:body.flightId,earnedAt:at,soPending:!service};
      if(verdict.qualifiedModel)state.models[verdict.qualifiedModel]??=body.flightId;
      return close(ok({flightId:body.flightId,...verdict}));
    });
    const confirmed=await Promise.allSettled(results);
    if(confirmed.some(r=>r.status!=='fulfilled'||r.value?.ok!==true)||!alive()||!persistent())return bad('unavailable',503);
    if(result.ok&&service)await service.refresh();
    return alive()&&persistent()?result:bad('unavailable',503);
  }
  async function state(){
    const results=[],service=provider();
    const result=atom((tx,s)=>{
      const pending=Object.values(s.feats).filter(f=>f.soPending);
      if(service){
        for(const feat of Object.values(s.feats)){
          if(feat.soPending)confirmStaged(tx,service,[feat.entryId],feat.earnedAt,results);
          else confirmRewardStaged(tx,service,feat.entryId,feat.earnedAt,results);
        }
        for(const feat of pending)feat.soPending=false;
      }
      return ok({feats:Object.values(s.feats).map(clone).sort((a,b)=>a.entryId.localeCompare(b.entryId)),models:Object.keys(s.models).sort()});
    });
    const confirmed=await Promise.allSettled(results);
    if(confirmed.some(r=>r.status!=='fulfilled'||r.value?.ok!==true)||!alive()||!persistent())return bad('unavailable',503);
    if(result.ok&&service&&results.length)await service.refresh();
    return alive()&&persistent()?result:bad('unavailable',503);
  }
  return Object.freeze({begin,end,state,dispose(){disposed=true;}});
}
