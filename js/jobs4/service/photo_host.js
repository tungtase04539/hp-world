import {v2Online,v2Account} from '../../v2/net_binding.js';
import {isI1V2Enabled} from '../../v2/integration/boot.js';
import {on} from '../../gamehooks.js';

export const PHOTO_JOB_HOST_VERSION = 1;

// An initialized registry's OFF decision wins over query/build fallbacks.
const photoEnabled = game => typeof game.v2?.getV2Enabled === 'function'
  ? game.v2.getV2Enabled() === true : isI1V2Enabled(game);

/** Enabled-session adapter for G6_SERVICE_CONTRACT_V1. openPhoto owns Photo4;
 * this host owns only its temporary lease and a private capture EventTarget.
 * Complete caller camera/clock ports pass through; other services are untouched.
 */
export function createPhotoJobHost(game, options = {}) {
  if (!photoEnabled(game)) return Object.freeze({version:PHOTO_JOB_HOST_VERSION,enabled:false,
    ready:Promise.resolve({ok:false,code:'disabled'}),serviceMount:()=>undefined,dispose(){}});
  const upstream=options.serviceMount,signal=options.signal;
  const online=v2Online(game)===true,account=online?v2Account(game):'solo';
  const lifetime = new AbortController();
  let disposed=false,adapter=null,entry=null,prepareEntry=null,attemptedEntry,attemptedPrepareEntry,preparing=null,readiness,failure='photo_not_ready',active=null;
  let stopReadiness=()=>{};
  const current=()=>!disposed&&!signal?.aborted&&photoEnabled(game)&&
    (v2Online(game)===true)===online&&(!online||v2Account(game)===account)&&options.current?.()!==false;
  function dispose(){
    if(disposed)return;disposed=true;stopReadiness();lifetime.abort();active?.dispose();adapter=null;
    failure='photo_session_unavailable';readiness=Promise.resolve({ok:false,code:failure});
    signal?.removeEventListener('abort',dispose);
  }
  signal?.addEventListener('abort',dispose,{once:true});
  function prepare(){
    if(preparing)return preparing;
    if(!current())return readiness=Promise.resolve({ok:false,code:'photo_session_unavailable'});
    const open=attemptedEntry=game.openPhoto,preparePhoto=attemptedPrepareEntry=game.preparePhoto;
    const attempt=new AbortController();
    let resolveReady,settled=false;
    const waiting=new Promise(resolve=>{resolveReady=resolve;});preparing=readiness=waiting;
    const finish=result=>{
      if(settled)return;settled=true;clearTimeout(timer);lifetime.signal.removeEventListener('abort',abort);
      if(!result.ok){attempt.abort();adapter=null;failure=result.code;}
      if(preparing===waiting)preparing=null;resolveReady(result);
    };
    const abort=()=>finish({ok:false,code:'photo_session_unavailable'});
    const timer=setTimeout(()=>finish({ok:false,code:'photo_ready_timeout'}),Math.min(30000,Math.max(1,options.readyTimeoutMs??8000)));
    lifetime.signal.addEventListener('abort',abort,{once:true});
    void (async()=>{
      try{
        const {preparePhotoJobMode}=await import('../../ui/photo4.js');
        if(settled)return;
        if(!current())throw Error('photo_session_unavailable');
        if(game.openPhoto!==open||game.preparePhoto!==preparePhoto)throw Error('photo_entry_unavailable');
        const instance=await preparePhotoJobMode(game,{enabled:true,signal:attempt.signal,timeoutMs:options.readyTimeoutMs});
        if(settled)return;
        if(!current())throw Error('photo_session_unavailable');
        if(game.openPhoto!==open||game.preparePhoto!==preparePhoto)throw Error('photo_entry_unavailable');
        adapter=instance;entry=open;prepareEntry=preparePhoto;failure=null;finish({ok:true});
      }catch(error){finish({ok:false,code:error.message});}
    })();return waiting;
  }
  function serviceMount(args){
    const extra=upstream?.(args);
    if(args?.task?.jobId!=='chup_anh')return extra;
    if(!current())throw Error('photo_session_unavailable');
    if(typeof extra?.camera?.read==='function'&&typeof extra?.camera?.setPose==='function'&&
      typeof extra?.clock?.captureToElapsedMs==='function'&&
      (typeof extra?.openCamera==='function'||typeof extra?.camera?.capture==='function'))return extra;
    if(!adapter)throw Error(failure??'photo_registration_unavailable');
    if(typeof game.openPhoto!=='function'||game.openPhoto!==entry||game.preparePhoto!==prepareEntry)throw Error('photo_entry_unavailable');
    if(typeof options.sampleClock!=='function'||typeof options.latestClock!=='function')throw Error('photo_clock_port_required');
    if(!args.root?.ownerDocument||typeof args.root.append!=='function')throw Error('photo_root_required');
    if(args.game&&args.game!==game)throw Error('photo_session_unavailable');
    if(!adapter.available())throw Error('photo_camera_busy');
    const {task,root}=args,p=game.pState?.pos,c=task.view?.camera,v=task.view?.position;
    if(!p||![p.x,p.y,p.z,c?.x,c?.y,c?.z,v?.x,v?.z].every(Number.isFinite))throw Error('photo_location_unavailable');
    if(Math.hypot(c.x-p.x,c.y-p.y-1.7,c.z-p.z)>12||Math.hypot(v.x-p.x,v.z-p.z)>12){
      const en=root?.ownerDocument?.documentElement?.lang==='en';
      const where=en?task.checkinName?.en??task.checkinName?.vi:task.checkinName?.vi;
      const message=en?`Too far from the photo spot${where?` (${where})`:''}. Walk closer, then take the job.`
        :`Quá xa điểm chụp${where?` (${where})`:''}, hãy lại gần hơn rồi nhận việc.`;
      const error=Object.assign(Error(`photo_location_required: ${message}`),
        {code:'photo_location_required',position:{x:v.x,z:v.z}});
      game.ui?.toast?.(message);throw error;
    }
    if(Math.hypot(c.x-p.x,Math.max(c.y,game.surfaceY(c.x,c.z)+.5)-p.y-1.7,c.z-p.z)>12)throw Error('photo_camera_surface_unreachable');
    // No listener on the public window event: only this lease's producer can
    // publish here. Public version-1 events still go to the normal album once.
    const doc=root?.ownerDocument,EventType=doc?.defaultView?.CustomEvent??globalThis.CustomEvent;
    const Target=doc?.defaultView?.EventTarget??globalThis.EventTarget,captureTarget=new Target();
    let lease=null,binding=null,ended=false,invalid=false,issued=null,lastConverted=-Infinity,lastMono=-Infinity,lastElapsed=-Infinity;
    const registered=()=>game.openPhoto===entry&&game.preparePhoto===prepareEntry;
    const live=()=>!ended&&!invalid&&current()&&registered()&&active===handle;
    function captureToElapsedMs(stamp){
      if(!live()||!lease?.current()||!binding||!issued||stamp!==issued.stamp||!Number.isSafeInteger(stamp)||
        stamp<=lastConverted||issued.elapsed<0||issued.elapsed>task.maxDurationMs)return NaN;
      lastConverted=stamp;return issued.elapsed;
    }
    function captureNow(){
      if(!live()||!binding)throw Error('photo_clock_unbound');
      // This fresh sample validates the fixed binding; it never moves zero.
      options.sampleClock();const sample=options.latestClock();
      const elapsed=sample?.value-binding.origin,converted=sample?.utc-binding.utcOrigin;
      if(!Number.isSafeInteger(sample?.utc)||sample.value<lastMono||!Number.isFinite(elapsed)||
        !Number.isFinite(converted)||Math.abs(converted-elapsed)>1||converted<0||converted>task.maxDurationMs){
        invalid=true;throw Error('photo_clock_stale');
      }
      // Integer UTC loses its sub-ms phase. Redeem only this producer stamp
      // using its retained monotonic sample, after checking the fixed UTC
      // relation above. Neither origin moves; G6's final rounding costs <=.5 ms.
      lastMono=sample.value;issued={stamp:sample.utc,elapsed};return sample.utc;
    }
    const handle={
      update(elapsedMs){
        if(!live())return;
        const sample=options.latestClock?.();
        if(!Number.isFinite(elapsedMs)||!Number.isFinite(sample?.value)||!Number.isSafeInteger(sample?.utc)||
          elapsedMs<lastElapsed||sample.value<lastMono){invalid=true;lease?.dispose();return;}
        if(!binding)binding={origin:sample.value-elapsedMs,utcOrigin:sample.utc-elapsedMs};
        else if(Math.abs(sample.value-binding.origin-elapsedMs)>1e-6){invalid=true;lease?.dispose();return;}
        lastMono=sample.value;lastElapsed=elapsedMs;
      },
      dispose(){if(ended)return;ended=true;issued=null;lease?.dispose();lease=null;if(active===handle)active=null;},
    };
    const camera={
      enter(){
        if(!current()||!registered()||active||ended)throw Error('photo_lease_unavailable');active=handle;
        try{lease=adapter.borrow({current:live,captureNow,focus:root,onCapture:detail=>{
          if(live()&&lease.current()&&issued?.stamp===detail.capturedAtMs)captureTarget.dispatchEvent(new EventType('hp-photo-shot',{detail}));
        }});}catch(error){active=null;throw error;}
        return handle;
      },
      read:()=>live()?lease?.read()??null:null,
      setPose(patch){if(!live()||!lease)throw Error('photo_lease_unavailable');issued=null;return lease.setPose(patch);},
    };
    return {...extra,camera,clock:{...extra?.clock,captureToElapsedMs},captureTarget,
      openCamera:()=>{if(!live()||!lease)return Promise.reject(Error('photo_lease_unavailable'));issued=null;return lease.open();}};
  }
  // main starts I1 before dot3q installs its lazy entry after Start. Retry once
  // when either entry appears or changes, using the existing frame hook. A
  // failed unchanged entry still needs explicit prepare(), without a retry loop.
  stopReadiness=on('frame',()=>{
    if(!current()){dispose();return;}
    if(!preparing&&typeof game.openPhoto==='function'&&
      (game.openPhoto!==attemptedEntry||game.preparePhoto!==attemptedPrepareEntry))void prepare();
  });
  if(signal?.aborted)dispose();else void prepare();
  return Object.freeze({version:PHOTO_JOB_HOST_VERSION,enabled:true,get ready(){return readiness;},prepare,serviceMount,dispose});
}
