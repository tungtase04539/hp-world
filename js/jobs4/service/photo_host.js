import {isI1V2Enabled} from '../../v2/integration/boot.js';
import {on} from '../../gamehooks.js';

export const PHOTO_JOB_HOST_VERSION = 1;

/** Enabled-session adapter for G6_SERVICE_CONTRACT_V1. openPhoto owns Photo4;
 * this host owns only its temporary lease and a private capture EventTarget.
 * Complete caller camera/clock ports pass through; other services are untouched.
 */
export function createPhotoJobHost(game, options = {}) {
  if (!isI1V2Enabled(game)) return Object.freeze({version:PHOTO_JOB_HOST_VERSION,enabled:false,
    ready:Promise.resolve({ok:false,code:'disabled'}),serviceMount:()=>undefined,dispose(){}});
  const upstream=options.serviceMount,signal=options.signal;
  const online=game.net?.online===true,account=online?game.net.economyAccountId?.():'solo';
  let disposed=false,adapter=null,entry=null,attemptedEntry,preparing=null,readiness,failure='photo_not_ready',active=null;
  let stopReadiness=()=>{};
  const current=()=>!disposed&&!signal?.aborted&&isI1V2Enabled(game)&&
    (game.net?.online===true)===online&&(!online||game.net.economyAccountId?.()===account)&&options.current?.()!==false;
  function dispose(){if(disposed)return;disposed=true;stopReadiness();active?.dispose();adapter=null;signal?.removeEventListener('abort',dispose);}
  signal?.addEventListener('abort',dispose,{once:true});
  function prepare(){
    if(preparing)return preparing;
    if(!current())return readiness=Promise.resolve({ok:false,code:'photo_session_unavailable'});
    attemptedEntry=game.openPhoto;
    preparing=(async()=>{
      try{const {preparePhotoJobMode}=await import('../../ui/photo4.js');
        if(!current())throw Error('photo_session_unavailable');
        const instance=await preparePhotoJobMode(game,{enabled:true,signal,timeoutMs:options.readyTimeoutMs});
        if(!current())throw Error('photo_session_unavailable');adapter=instance;entry=game.openPhoto;failure=null;stopReadiness();return {ok:true};
      }catch(error){adapter=null;failure=error.message;return {ok:false,code:failure};}
      finally{preparing=null;}
    })();readiness=preparing;return preparing;
  }
  function serviceMount(args){
    const extra=upstream?.(args);
    if(args?.task?.jobId!=='chup_anh')return extra;
    if(!current())throw Error('photo_session_unavailable');
    if(typeof extra?.camera?.read==='function'&&typeof extra?.camera?.setPose==='function'&&
      typeof extra?.clock?.captureToElapsedMs==='function'&&
      (typeof extra?.openCamera==='function'||typeof extra?.camera?.capture==='function'))return extra;
    if(!adapter)throw Error(failure??'photo_registration_unavailable');
    if(typeof game.openPhoto!=='function'||game.openPhoto!==entry)throw Error('photo_entry_unavailable');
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
    const live=()=>!ended&&!invalid&&current()&&active===handle;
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
        if(!current()||active||ended)throw Error('photo_lease_unavailable');active=handle;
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
  // when that entry first appears, using the existing frame hook, with no timer
  // or repeated preparations of an entry that swallowed a registration error.
  stopReadiness=on('frame',()=>{
    if(!current()){dispose();return;}
    if(!adapter&&!preparing&&typeof game.openPhoto==='function'&&game.openPhoto!==attemptedEntry)void prepare();
  });
  void prepare();
  return Object.freeze({version:PHOTO_JOB_HOST_VERSION,enabled:true,get ready(){return readiness;},prepare,serviceMount,dispose});
}
