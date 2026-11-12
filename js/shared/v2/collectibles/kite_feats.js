// KF1b: deterministic evidence only. No host clock, storage, renderer or I/O.
import {createKiteState,launchKite,stepKite,kitePosition,resolveKite} from '../../../hobby/kite_sim.js';
import {createKitePose} from '../../../hobby/kite_pose.js';
import {KITE_WIND_BASE,kiteSeaBreeze,kiteWind,kiteSkyOk} from '../../kite.js';
import {kiteSpotById} from '../../kite_spots.js';
import {GAME_DAY_S} from '../clock.js';
import {KITE_FEAT_IDS,KITE_MODEL_IDS} from './ids.js';

export const KITE_STEP_MS=50, KITE_MAX_SAMPLES=12000;
export const KITE_TERMINALS=Object.freeze(['stop','landed','tangled','cap','abort']);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const deepFreeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(deepFreeze);Object.freeze(value);}return value;};
const goodTime=t=>Number.isSafeInteger(t)&&t>=0;
export const kiteUuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const kiteExact=(body,keys)=>!!body&&Object.getPrototypeOf(body)===Object.prototype&&Object.keys(body).length===keys.length&&keys.every(k=>Object.hasOwn(body,k));
export const kiteQuantize=v=>Math.round(Math.max(-1,Math.min(1,Number.isFinite(v)?v:0))*100);
export function kiteModelForItem(catalog,item){
  return catalog?.rows?.find(r=>r.page==='dieu'&&r.kind==='model'&&r.legacy===item&&KITE_MODEL_IDS.includes(r.id))?.id??null;
}

// Wind/sky is an immutable begin snapshot from api/so's schedule. Hours advance
// at the v2 rate, independently of display time, in both preview and replay.
export function kiteEnvironment(hour,weather){
  if(!Number.isFinite(hour)||hour<0||hour>=24||!weather||!Number.isFinite(weather.wind)||weather.wind<0||weather.wind>1||
    !Number.isFinite(weather.precipitation)||weather.precipitation<0||weather.precipitation>1||typeof weather.state!=='string')throw Error('invalid_environment');
  const x=weather.windVector?.x??1,z=weather.windVector?.z??.3;
  if(![x,z].every(Number.isFinite))throw Error('invalid_environment');
  return deepFreeze({kind:'kf1.frozen-weather-v2-hour/1',hour,weather:{state:weather.state,wind:weather.wind,precipitation:weather.precipitation,windVector:{x,z}}});
}
export const kiteHourAt=(flight,tMs)=>((flight.environment.hour+(tMs-flight.t0)*24/(GAME_DAY_S*1000))%24+24)%24;
const PARTNER_SPOT=/^bai_ven_song_cam_[1-4]$/;
const partnerSpot=id=>id==='square'||PARTNER_SPOT.test(id);
const partnerPresent=(spot,hour,weather)=>!!spot&&partnerSpot(spot.id)&&hour>=8&&hour<18&&kiteSkyOk(weather);
function partnerPoint(spot,weather){
  let x=weather?.windVector?.x??1,z=weather?.windVector?.z??.3;
  if(Math.hypot(x,z)<.000001){x=1;z=.3;}
  const a=Math.atan2(z,x)+Math.PI/2;
  return {x:spot.x+10*Math.cos(a),z:spot.z+10*Math.sin(a)};
}
export function kitePartner(spot,tMs,hour,weather){
  const s=kiteSpotById(typeof spot==='string'?spot:spot?.id);
  if(!goodTime(tMs)||!partnerPresent(s,hour,weather))return null;
  const p=partnerPoint(s,weather);
  return deepFreeze({kite_id:'life2_kite_phuong',x:p.x,z:p.z,line:32,spotId:s.id});
}

export function encodeKiteTrace(inputs,sampleCount){
  if(!(inputs instanceof Int8Array)||!Number.isInteger(sampleCount)||sampleCount<0||sampleCount>KITE_MAX_SAMPLES||inputs.length<sampleCount*2)throw Error('invalid_trace');
  let binary='';for(let i=0;i<sampleCount*2;i++)binary+=String.fromCharCode(inputs[i]&255);
  return btoa(binary);
}
export function validateKiteEnd(body){
  if(!kiteExact(body,['flightId','packed','sampleCount','reason'])||!kiteUuid(body.flightId)||!KITE_TERMINALS.includes(body.reason)||
    !Number.isInteger(body.sampleCount)||body.sampleCount<0||body.sampleCount>KITE_MAX_SAMPLES||typeof body.packed!=='string'||
    body.packed.length!==4*Math.ceil(body.sampleCount*2/3)||JSON.stringify(body).length>40960)return false;
  return true;
}
export function decodeKiteTrace(packed,sampleCount){
  if(!Number.isInteger(sampleCount)||sampleCount<0||sampleCount>KITE_MAX_SAMPLES||typeof packed!=='string'||packed.length!==4*Math.ceil(sampleCount*2/3)||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(packed))throw Error('invalid_trace');
  const binary=atob(packed);
  if(binary.length!==sampleCount*2||btoa(binary)!==packed)throw Error('invalid_trace');
  const out=new Int8Array(binary.length);
  for(let i=0;i<out.length;i++){out[i]=binary.charCodeAt(i);if(out[i]<-100||out[i]>100)throw Error('invalid_trace');}
  return out;
}

/** A flight owns all windows. step consumes one completed interval, using the
 * predicate at BOTH endpoints. Only the owned model set crosses launches. */
export function createKiteFeatTracker(policy){
  if(policy?.format!=='kf1.kite-policy/1'||policy.replay?.stepMs!==50||policy.replay?.maxSamples!==12000)throw Error('invalid_kite_policy');
  const p=policy.feats, ticks=s=>Math.round(s*1000/KITE_STEP_MS), state=createKiteState(),wind={ms:0,dx:1,dz:0},hand={x:0,y:0,z:0};
  const turnPhis=new Float64Array(ticks(p.dt03.turnMaxS)+1);
  let flight,spot,partner,peers,models,earned,atSamples,n=0,closed=true,stable=false,reached=false,disturbed=false;
  let stableN=0,pairN=0,lightN=0,steadyN=0,flyingN=0,recoverN=0,heading0=0,baseOld=0,warningOld=false,turnSign=0,turnN=0,afterN=-1;
  const award=id=>{const key='so.dieu.'+id;if(!earned.has(key)){earned.add(key);atSamples[key]=n;}};
  function launch(next,{qualifiedModels=[],peerIntervals=[]}={}){
    if(!next||!goodTime(next.t0)||![next.anchor?.x,next.anchor?.y,next.anchor?.z].every(Number.isFinite)||!kiteModelForIdentity(next.modelId))throw Error('invalid_flight');
    flight=structuredClone(next);flight.environment=kiteEnvironment(next.environment.hour,next.environment.weather);deepFreeze(flight);
    spot=kiteSpotById(flight.spotId);if(!spot)throw Error('invalid_flight');
    models=new Set(qualifiedModels.filter(kiteModelForIdentity));peers=structuredClone(peerIntervals);partner=partnerPoint(spot,flight.environment.weather);
    earned=new Set();atSamples={};n=0;closed=false;stable=false;reached=false;disturbed=false;
    stableN=pairN=lightN=steadyN=flyingN=recoverN=turnSign=turnN=0;afterN=-1;warningOld=false;
    launchKite(state);kiteWind(flight.t0,flight.environment.weather,flight.environment.hour,waterside(),wind);
    // Initial legacy hold's LEFT contact, rotated to face downwind. Fixed hand:
    // replay deliberately excludes rig animation, launch backstep and obstacles.
    const left=createKitePose().left,yaw=Math.atan2(wind.dx,wind.dz),c=Math.cos(yaw),s=Math.sin(yaw);
    hand.x=flight.anchor.x+left[0]*c+left[2]*s;hand.y=flight.anchor.y+left[1];hand.z=flight.anchor.z-left[0]*s+left[2]*c;
    kitePosition(state,wind,hand);resolveKite(state,0,flight.anchor.y,-Infinity);
    baseOld=base(flight.environment.hour);return tracker;
  }
  function waterside(){return spot.kind==='riverbank'||spot.kind==='beach'?1:0;}
  function base(hour){return KITE_WIND_BASE+10*flight.environment.weather.wind+1.8*kiteSeaBreeze(hour)+.8*waterside();}
  function companion(from,to){
    let d=Math.hypot(partner.x-flight.anchor.x,partner.z-flight.anchor.z);
    if(partnerPresent(spot,kiteHourAt(flight,from),flight.environment.weather)&&partnerPresent(spot,kiteHourAt(flight,to),flight.environment.weather)&&d>=p.dt05.minAnchorDistanceM&&d<=p.dt05.maxAnchorDistanceM)return true;
    for(let i=0;i<peers.length;i++){
      const peer=peers[i];d=Math.hypot(peer.anchor?.x-flight.anchor.x,peer.anchor?.z-flight.anchor.z);
      if(peer.accountId!==flight.accountId&&peer.spotId===spot.id&&peer.fromMs<=from&&peer.toMs>=to&&d>=p.dt05.minAnchorDistanceM&&d<=p.dt05.maxAnchorDistanceM)return true;
    }
    return false;
  }
  function step(steer,lineInput){
    if(closed||n>=KITE_MAX_SAMPLES||state.mode==='landed'||state.mode==='tangled')return false;
    if(!Number.isInteger(steer)||!Number.isInteger(lineInput)||Math.abs(steer)>100||Math.abs(lineInput)>100)throw Error('invalid_controls');
    const from=flight.t0+n*KITE_STEP_MS,to=from+KITE_STEP_MS,phi=state.phi,wasFlying=state.mode==='flying';
    const hour=kiteHourAt(flight,from);kiteWind(from,flight.environment.weather,hour,waterside(),wind);
    stepKite(state,.05,wind.ms,steer/100,lineInput/100);kitePosition(state,wind,hand);resolveKite(state,.05,flight.anchor.y,-Infinity);n++;
    const nextStable=state.mode==='flying'&&state.altitude>=policy.stable.minAltitudeM,interval=stable&&nextStable;
    const heading=Math.atan2(wind.dz,wind.dx),baseNow=base(hour),warning=state.windWarning;
    flyingN=wasFlying&&state.mode==='flying'?flyingN+1:0;
    if(nextStable)reached=true;
    if(!interval){stableN=pairN=lightN=steadyN=recoverN=turnN=turnSign=0;afterN=-1;if(nextStable)heading0=heading;}
    else{
      stableN++;if(stableN>=ticks(p.dt01.stableS))award('dt01');
      if(Math.abs(wrap(heading-heading0))>=p.dt02.headingDeltaDeg*Math.PI/180-1e-12)award('dt02');
      pairN=companion(from,to)?pairN+1:0;if(pairN>=ticks(p.dt05.stableS))award('dt05');
      lightN=baseOld<=p.dt06.maxBaseWindMps&&baseNow<=p.dt06.maxBaseWindMps?lightN+1:0;if(lightN>=ticks(p.dt06.stableS))award('dt06');
      steadyN=!warning&&!warningOld&&Math.abs(wrap(state.phi-phi))/.05<=p.dt07.maxAbsPhiRateRadS+1e-12?steadyN+1:0;
      if(steadyN>=ticks(p.dt07.stableS))award('dt07');
      if(afterN>=0){afterN++;if(afterN>=ticks(p.dt03.stableAfterS))award('dt03');}
      else if(steer){
        const sign=Math.sign(steer),max=ticks(p.dt03.turnMaxS);
        if(sign!==turnSign){turnSign=sign;turnN=0;turnPhis[0]=phi;}
        turnN++;turnPhis[turnN%(max+1)]=state.phi;
        const start=turnPhis[Math.max(0,turnN-max)%(max+1)];
        if(sign*wrap(state.phi-start)>=p.dt03.minDeltaPhiRad-1e-12)afterN=0;
      }else{turnN=turnSign=0;}
    }
    // A warning can coexist with S. It arms recovery once; the subsequent
    // completed S intervals count, including warning samples, exactly as S.
    const disturbance=warning||state.mode==='stall'||state.mode==='falling';
    if(reached&&disturbance&&!disturbed){disturbed=true;recoverN=0;}
    else if(disturbed&&interval){recoverN++;if(recoverN>=ticks(p.dt04.recoveryStableS))award('dt04');}
    if(state.mode==='landed'||state.mode==='tangled'){disturbed=false;recoverN=0;}
    stable=nextStable;warningOld=warning;baseOld=baseNow;return true;
  }
  function finish(reason){
    if(!flight||!KITE_TERMINALS.includes(reason))throw Error('invalid_terminal');
    if(!closed){
      if(reason==='stop'&&reached&&state.mode==='flying'&&flyingN>=ticks(p.dt09.flyingLastS)&&state.L<=p.dt09.maxLineM+1e-9)award('dt09');
      if(earned.has('so.dieu.dt01')){
        models.add(flight.modelId);if(models.size>=p.dt08.distinctModels)award('dt08');
        if(spot.r-Math.hypot(flight.anchor.x-spot.x,flight.anchor.z-spot.z)>=p.dt10.minSpotInsetM-1e-9)award('dt10');
      }
      closed=true;
    }
    return deepFreeze({ids:KITE_FEAT_IDS.filter(id=>earned.has(id)),qualifiedModel:earned.has('so.dieu.dt01')?flight.modelId:null,
      sampleCount:n,atSamples:{...atSamples},reason});
  }
  const tracker=Object.freeze({launch,step,finish,get sampleCount(){return n;},get state(){return {...state};},get hand(){return {...hand};},
    get provisional(){return KITE_FEAT_IDS.filter(id=>earned?.has(id));}});
  return tracker;
}
const kiteModelForIdentity=id=>KITE_MODEL_IDS.includes(id);

export function replayKiteFlight(policy,flight,inputs,{qualifiedModels=[],peerIntervals=[],reason='stop',onSample}={}){
  if(!(inputs instanceof Int8Array)||inputs.length%2||inputs.length>KITE_MAX_SAMPLES*2)throw Error('invalid_trace');
  const tracker=createKiteFeatTracker(policy).launch(flight,{qualifiedModels,peerIntervals});
  for(let i=0;i<inputs.length;i+=2){
    if(!tracker.step(inputs[i],inputs[i+1]))throw Error('trace_after_landing');
    if(onSample)onSample(tracker.state,tracker.sampleCount);
  }
  return tracker.finish(reason);
}
