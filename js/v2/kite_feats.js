import {v2Online} from './net_binding.js';
// Owner KF1b. Import inert; injected authenticated port is the only online path.
import {getV2Enabled} from './registry.js';
import {createKiteFeatTracker,encodeKiteTrace,kitePartner,kiteHourAt,kiteQuantize,KITE_MAX_SAMPLES} from '../shared/v2/collectibles/kite_feats.js';
import {createSoloKiteFeats} from './solo/kite_feats.js';
import {kiteSkyOk} from '../shared/kite.js';

const games=new WeakMap(),bad=()=>({ok:false,error:'unavailable',status:503});
const disabled=Object.freeze({enabled:false,ready:Promise.resolve(),begin:async()=>bad(),update(){},end:async()=>bad(),reconcile:async()=>bad(),dispose:async()=>{},whenIdle:async()=>{},current:()=>false});
const enabled=game=>game.v2?.getV2Enabled?.()??getV2Enabled();
const ownStop=reason=>['stop','button','key','escape'].includes(reason);
const PARTNER_SPOT=/^bai_ven_song_cam_[1-4]$/;

/** A single bounded recording. Integrate controls over sub-50ms frames, then
 * quantize once per COMPLETED interval. dt is bounded as in the legacy session;
 * an elapsed-time gap never generates extra samples. No per-frame allocations. */
export function startKiteFeats(game,ports=game?.kiteFeatPorts??{}){
  if(!game)return disabled;
  if(!enabled(game)){games.get(game)?.dispose();return disabled;}
  const owner=ports.identity?.(),online=!!v2Online(game),existing=games.get(game);
  if(existing?.current()&&existing.owner===owner)return existing;
  existing?.dispose();
  const controller=new AbortController(),pending=new Set(),ring=new Int8Array(KITE_MAX_SAMPLES*2),knownModels=new Set();
  let disposed=false,attempt=0,flight=null,tracker=null,solo=null,count=0,partialMs=0,steerSum=0,lineSum=0,recording=false,lastClock=null,partner=null,partnerAt=-Infinity,status='loading',lastResult=null;
  const current=()=>!disposed&&!controller.signal.aborted&&!ports.signal?.aborted&&enabled(game)&&ports.identity?.()===owner&&!!v2Online(game)===online&&ports.current?.()!==false;
  const clock=ports.now??Date.now;
  const track=promise=>{pending.add(promise);promise.finally(()=>pending.delete(promise)).catch(()=>{});return promise;};
  const removePartner=()=>{partnerAt=-Infinity;if(partner){partner=null;ports.partner?.(null);}};
  const clear=()=>{recording=false;flight=null;tracker=null;partialMs=steerSum=lineSum=0;removePartner();};
  const request=(path,method,body)=>{
    if(!current()||typeof ports.request!=='function')return Promise.resolve(bad());
    return ports.request(path,{method,...(body?{body}:{}),signal:controller.signal,expectedIdentity:owner});
  };
  // A stopped launch can still have an accepted begin in transit. Close that
  // receipt without exposing its result; expectedIdentity is still enforced by
  // the host port. A changed account must never reuse the former credentials.
  const closeLate=f=>{
    if(!f?.flightId)return Promise.resolve();
    const body={flightId:f.flightId,packed:'',sampleCount:0,reason:'abort'};
    if(!online)return Promise.resolve(solo?.end(body)).catch(()=>{});
    if(ports.identity?.()!==owner||!!v2Online(game)!==online||typeof ports.request!=='function')return Promise.resolve();
    return Promise.resolve(ports.request('/v1/kite_feats/end',{method:'POST',body,signal:new AbortController().signal,expectedIdentity:owner})).catch(()=>{});
  };
  const soService=()=>typeof ports.so==='function'?ports.so():ports.so;
  // Only So dependency waits drain on abort; authority replies remain awaited.
  const untilAbort=p=>new Promise(resolve=>{
    const done=()=>{controller.signal.removeEventListener('abort',done);resolve();};
    if(controller.signal.aborted)done();
    else controller.signal.addEventListener('abort',done,{once:true});
    Promise.resolve(p).then(done,done);
  });
  const service={
    enabled:true,owner,current,
    get status(){return current()?status:'unavailable';},get result(){return current()?lastResult:null;},
    get sampleCount(){return count;},get provisional(){return tracker?.provisional??[];},
    begin(spotId,kiteItem){
      return track((async()=>{
        const token=++attempt;clear();count=0;lastResult=null;
        await service.ready;if(!current()||token!==attempt)return bad();
        const body={requestId:globalThis.crypto.randomUUID(),spotId,kiteItem};
        let accepted;
        try{accepted=online?await request('/v1/kite_feats/begin','POST',body):await solo?.begin(body);}catch{accepted=bad();}
        if(!current()||token!==attempt){if(accepted?.ok)await closeLate(accepted.data);return bad();}
        if(!accepted?.ok){status='unavailable';return accepted??bad();}
        const f=accepted.data;
        if(f?.requestId!==body.requestId||f.spotId!==spotId||f.kiteItem!==kiteItem||f.policyVersion!==ports.policy.version){status='unavailable';return bad();}
        flight=f;tracker=createKiteFeatTracker(ports.policy).launch(flight,{qualifiedModels:[...knownModels]});lastClock=clock();recording=true;status='recording';
        updatePartner(lastClock);return accepted;
      })());
    },
    update(dt,steer,lineInput){
      if(!current()){void service.dispose();return;}
      if(!recording)return;
      const now=clock(),gap=now-lastClock;lastClock=now;
      // A stalled display contributes at most one bounded simulation frame.
      // Close the recording on a long gap so windows cannot bridge it.
      if(!Number.isFinite(gap)||gap<0){void service.end('abort');return;}
      if(gap>2000){void service.end('abort');return;}
      let ms=Math.max(0,Math.min(50,Number.isFinite(dt)?dt*1000:0));
      const s=Math.max(-1,Math.min(1,Number.isFinite(steer)?steer:0)),l=Math.max(-1,Math.min(1,Number.isFinite(lineInput)?lineInput:0));
      while(ms>1e-8&&recording){
        const take=Math.min(50-partialMs,ms);partialMs+=take;steerSum+=s*take;lineSum+=l*take;ms-=take;
        if(partialMs>=50-1e-8){
          const qs=kiteQuantize(steerSum/50),ql=kiteQuantize(lineSum/50);
          ring[count*2]=qs;ring[count*2+1]=ql;
          if(!tracker.step(qs,ql)){void service.end('abort');return;}
          count++;partialMs=steerSum=lineSum=0;
          updatePartner(flight.t0+count*50);
          if(count>=KITE_MAX_SAMPLES){void service.end('cap');return;}
        }
      }
    },
    end(reason='abort'){
      const token=attempt;
      if(!recording){attempt++;clear();return Promise.resolve(bad());}
      recording=false;removePartner();
      const f=flight,body={flightId:f.flightId,packed:encodeKiteTrace(ring,count),sampleCount:count,
        reason:ownStop(reason)?'stop':['landed','tangled','cap'].includes(reason)?reason:'abort'};
      return track((async()=>{
        let result;
        try{result=online?await request('/v1/kite_feats/end','POST',body):await solo.end(body);}catch{result=bad();}
        if(!current()||token!==attempt)return bad();
        lastResult=result;status=result?.ok?'saved':'unavailable';flight=null;tracker=null;
        if(result?.ok){
          if(result.data?.qualifiedModel)knownModels.add(result.data.qualifiedModel);
          const so=soService();await untilAbort(so?.ready);if(!current()||token!==attempt)return bad();await untilAbort(so?.refresh?.());
        }
        return current()&&token===attempt?result:bad();
      })());
    },
    reconcile(){return track((async()=>{
      await service.ready;if(!current())return bad();
      let result;try{result=online?await request('/v1/kite_feats','GET'):await solo.state();}catch{result=bad();}
      if(!current())return bad();
      if(result?.ok){for(const model of result.data?.models??[])knownModels.add(model);const so=soService();await untilAbort(so?.ready);if(current())await untilAbort(so?.refresh?.());}
      return current()?result:bad();
    })());},
    async whenIdle(){await service.ready;while(pending.size)await Promise.allSettled([...pending]);},
    async dispose(){
      if(!disposed){
        if(flight&&recording)track(closeLate(flight));
        disposed=true;attempt++;controller.abort();clear();solo?.dispose();ports.signal?.removeEventListener('abort',teardown);ports.events?.removeEventListener?.('hp-game-teardown',teardown);ports.events?.removeEventListener?.('pagehide',teardown);
      }
      await service.whenIdle();
    },
  };
  function updatePartner(t){
    if(!flight)return;
    const hour=kiteHourAt(flight,t),active=hour>=8&&hour<18&&kiteSkyOk(flight.environment.weather)&&
      (flight.spotId==='square'||PARTNER_SPOT.test(flight.spotId));
    if(active===!!partner){
      // The existing remote renderer expires rows after12s. Refresh the SAME
      // anonymous row at the lease cadence, including solo with no network poll.
      if(partner&&t-partnerAt>=3500){partnerAt=t;ports.partner?.(partner);}
      return;
    }
    const next=kitePartner(flight.spotId,t,kiteHourAt(flight,t),flight.environment.weather);
    if(next?.x===partner?.x&&next?.z===partner?.z)return;
    partner=next;partnerAt=t;ports.partner?.(next);
  }
  const teardown=()=>{void service.dispose();};
  service.ready=(async()=>{
    if(!owner||!ports.policy||!ports.catalog){status='unavailable';return;}
    if(!online){
      const so=soService();await untilAbort(so?.ready);if(!current())return;
      solo=createSoloKiteFeats({store:ports.store,accountId:String(owner),policy:ports.policy,catalog:ports.catalog,so:soService,
        now:clock,position:ports.position??(()=>game.pState?.pos),environment:ports.environment,owned:ports.owned,isCurrent:current,signal:controller.signal});
    }
    status='ready';
  })().catch(()=>{status='unavailable';});
  games.set(game,service);
  ports.signal?.addEventListener('abort',teardown,{once:true});ports.events?.addEventListener?.('hp-game-teardown',teardown);ports.events?.addEventListener?.('pagehide',teardown);
  if(ports.signal?.aborted)teardown();return service;
}
