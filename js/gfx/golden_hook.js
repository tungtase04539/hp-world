// QA scene control. This module has no effects on a public page.
import { qaAllowed } from '../qagate.js';
import { LM } from '../mapdata.js';
import { WEATHER_WET_U } from '../weather.js';
import { on } from '../gamehooks.js';
export const version = 'hp-golden-hook/1';
export const isInert = () => !qaAllowed();
// Kept local because this shipped module must not depend on QA tools.
// Node regression tests compare this resolver to golden_lib for every camera.
function pose(scene, key) {
  const c=scene.cameras[key], p=LM[c.lm];
  if (!c || !p) throw Error('Unknown camera landmark');
  const x=p[0]+c.dx,z=p[1]+c.dz,sx=Math.sin(c.yaw),sz=Math.cos(c.yaw);
  return c.targetAboveGround!==undefined
    ? {eye:[x-sx*c.dist,c.targetAboveGround+Math.tan(c.pitch)*c.dist,z-sz*c.dist],target:[x,c.targetAboveGround,z],fov:c.fov}
    : {eye:[x,c.eyeAboveGround,z],target:[x+sx*100,c.eyeAboveGround-Math.tan(c.pitch)*100,z+sz*100],fov:c.fov};
}
export function planApply(scene, condKey, camKey) {
  const c=scene.conditions[condKey];if (!c) throw Error('Unknown condition');
  const [hour,minute]=c.hour.split(':').map(Number),[,month,day]=c.date.split('-').map(Number);
  return [
    {call:'setTime',args:[(hour*60+minute)/1440]},
    {call:'weather.force',args:[c.weather,true]},
    {call:'wetness',args:[c.wetness??null]},
    {call:'world.trees.setDate',args:[month,day]},
    {call:'camera',args:[pose(scene,camKey)]},
    {call:'settle',args:[{phases:['stream','signFade','renderStable'],signFadeMs:500,minFrames:6,stableFrames:3}]},
  ];
}
// Atlas UVs must not depend on which streets were visited earlier. Recycle
// only an idle atlas, using its exposed allocator and geometry attributes.
export function resetSignSlots(atlas){
  if(!atlas?.lru||atlas.stats.pending)return false;
  const {lru,mesh,residency}=atlas;lru.owner.fill(-1);lru.slot.fill(-1);lru.used.fill(0);lru.clock=0;
  for(let i=0;i<lru.version.length;i++)lru.version[i]++;
  const ready=mesh.geometry.getAttribute('aSignReady');ready.array.fill(0);ready.needsUpdate=true;mesh.count=0;
  residency.x=NaN;residency.z=NaN;return true;
}
export function install(h=globalThis.window?.__hp, {assetController=null}={}) {
  if (!qaAllowed() || !h) return null;
  if (h.golden?.version===version) return h.golden;
  let data=null, applied=null, wetness=null, paused=false, frames=0, applyFrame=0, released=false, assetBusy=()=>false, shadowPending=false;
  const clock=globalThis.__goldenClock, wallNow=clock?.wallNow || Date.now.bind(Date);
  const saved={aerial:h._aerialCam, camera:h.camera.clone(), visible:h.player.group.visible, occlusion:h.camOcclusion(), time:h.dayNight.t,
    date:h.world.trees.getDate(), weather:h.weather.rendered?.state, wet:WEATHER_WET_U.value};
  const restores=[];
  let signDrawn=-1,signLastInstall=0;
  const scheduleNow=()=>clock?.state?.().ms??performance.now();
  function signFade(){
    const signs=h.world.shopSignAtlas?.stats,now=scheduleNow();
    if(!signs)return {elapsedMs:500,ready:true,drawn:0};
    if(signs.drawn!==signDrawn || signs.pending || signs.required>signs.resident){signDrawn=signs.drawn;signLastInstall=now;}
    const elapsedMs=Math.max(0,now-signLastInstall);
    return {elapsedMs,ready:elapsedMs>=500,drawn:signDrawn??0};
  }
  function wrap(obj,key,wrapper) {if(!obj||typeof obj[key]!=='function')return;const fn=obj[key];obj[key]=wrapper(fn);restores.push(()=>{obj[key]=fn;});}
  const visual=fn=>clock?.withVisual?clock.withVisual(fn):fn();
  // Activity groups use wall-clock phase independently of traffic/NPC dt.
  // Keep their Date clock canonical while performance time can stream assets.
  if(clock?.withVisual)wrap(Date,'now',fn=>()=>visual(()=>fn()));
  wrap(h.weather,'update',fn=>function(...args){const w=visual(()=>fn.apply(this,args));if(wetness!==null){WEATHER_WET_U.value=wetness;if(w)w.wetness=wetness;}return w;});
  wrap(h.weather,'visuals',fn=>function(...args){return visual(()=>fn.apply(this,args));});
  // Render-time visibility wins over actor LOD and UI updates earlier in the
  // frame. These public groups have history-dependent poses even with dt=0.
  const hidden=new Map();let hideActors=true;
  function hide(o){if(!o)return;if(!hidden.has(o))hidden.set(o,o.visible);o.visible=false;}
  function hideDynamics(){
    if(!hideActors)return;
    hide(h.player.group);hide(h.player.blob);
    h.scene?.traverse?.(o=>{
      if (/^(npc4_|traffic_)/.test(o.name||'') || o.isSprite ||
          (o.isInstancedMesh && o.geometry?.parameters?.width===.18 && o.geometry?.parameters?.height===.11)) hide(o);
    });
    for(const a of h.npc4?.actors||[]){hide(a.namedRef?.rig?.group);hide(a.namedRef?.sprite);hide(a.namedRef?.board);}
  }
  const stopDynamic=on('frame',()=>{if(applied)hideDynamics();});
  wrap(h.scene,'onBeforeRender',fn=>function(...args){
    const result=visual(()=>fn.apply(this,args));
    // The chained callback includes the atlas. Re-run its public update on
    // scheduling time, after tree sway has consumed the fixed visual phase.
    h.world.shopSignAtlas?.update(h.renderer,h._aerialCam||h.camera);
    signFade();
    if(applied){hideDynamics();if(shadowPending){h.renderer.shadowMap.needsUpdate=true;shadowPending=false;}}
    return result;
  });
  for(const [obj,keys] of [[h.traffic,['update']],[h.npc4,['update','updateRiders','updateTrafficWalkers']]])
    for(const key of keys)wrap(obj,key,fn=>function(...args){return paused?(key==='update'?obj.stats?.():undefined):fn.apply(this,args);});
  // The base ray helper traverses hidden objects too. Exclude them for this QA
  // session so the deliberately hidden player cannot report a zero-metre hit.
  wrap(h,'pick',fn=>function(...args){
    const changed=[];
    h.scene.traverse(o=>{let visible=true;for(let p=o;p;p=p.parent)visible=visible&&p.visible;
      if((!visible||o.name==='sky_dome')&&typeof o.raycast==='function'){changed.push([o,o.raycast]);o.raycast=()=>{};}});
    try{return fn.apply(this,args);}finally{for(const[o,raycast]of changed)o.raycast=raycast;}
  });
  const stopFrames=on('rendered',()=>{frames++;if(applied)h.player.group.visible=false;});
  // Import only after the QA gate; its controller is already loaded by the game.
  let readyPromise,assetApi=null;
  const ready=()=>readyPromise ||= (assetController?Promise.resolve(assetController):import('../assets.js')).then(m=>{assetApi=m;assetBusy=m.assetsBusy;});
  function aim(relative, absolute=false) {
    const eye=[...relative.eye],target=[...relative.target];
    if(!absolute){const ground=h.gh(eye[0],eye[2]);eye[1]+=ground;target[1]+=ground;}
    const c=new h.THREE.PerspectiveCamera(relative.fov,h.camera.aspect,.1,16000);
    c.position.fromArray(eye);c.lookAt(...target);c.updateMatrixWorld(true);
    h.teleport(eye[0],eye[2],0,.05,.1);h.camOcclusion(false);
    h.camera.copy(c);h.camera.updateMatrixWorld(true);h._aerialCam=c;h.player.group.visible=false;
    h.renderer.shadowMap.needsUpdate=true;
    return {eye,target,fov:c.fov,aspect:c.aspect};
  }
  function streetStats(){const street=h.gfx?.street,s=street?.frameStats?.()??street?.stats?.();return s?.frame??s??null;}
  function settledStreet(){
    const stats=streetStats(),s=stats?.frame??stats;
    return !!s?.ready&&!s.planning&&!s.needsInitialPlan&&!s.failure&&!s.contextLost&&!s.pending&&!s.pendingActivation&&!s.pendingFacts&&!s.coalescing;
  }
  function queues() {
    const city=h.cityx?.stats?.(),horizon=h.horizonCity?.stats?.();
    const signs=h.world.shopSignAtlas?.stats;
    return {landmarks:h.world.lmProc?.pending||0, assets:!!assetBusy(),
      shopSigns:(signs?.pending||0)+Math.max(0,(signs?.required||0)-(signs?.resident||0)),
      cityx:city?.pending??(!h.cityx&&!h.cityxError&&new URLSearchParams(location.search).get('cityx')==='1'),
      cityxTransitions:(city?.handoff?.transitioning||0)+(city?.retiring||0),
      horizon:horizon?.pending||0, cityxError:h.cityxError||city?.error||null,
      horizonState:horizon?.state??null, landmarkError:h.world.lmProc?.error??null,
      street:!!(h.gfx?.street && !settledStreet())};
  }
  // Warm streaming without repeatedly drawing the whole world. The actual
  // settle gate below still observes at least six complete game renders.
  async function prepareStreams(timeoutMs=90000){
    if(!clock?.advance)return {ms:0,ticks:0,ready:false,reason:'no virtual clock'};
    const start=wallNow();let ticks=0,quiet=0,lastModels='';clock.hold();
    try{while(wallNow()-start<timeoutMs){
      clock.advance(1/30);ticks++;
      h.weather.visuals(h.camera);
      h.npc4?.prepareRiders?.(h.traffic.agents,h.camera);
      h.traffic.update(0,0,h.pState.pos,h.camera.position,h.camera,0);
      h.npc4?.update?.(0,0,h.pState.pos,h.dayNight.hours,h.camera,false);
      h.npc4?.updateTrafficWalkers?.(h.traffic.agents,h.camera,0,0,h.pState.pos);
      h.npc4?.updateRiders?.(h.traffic.agents,h.camera,0,h.pState.pos);
      assetApi.updateAssets(1/30,h.pState.pos);assetApi.pumpAssetUploads(8);
      h.cityx?.update(h.pState.pos,h._aerialCam,h.dayNight.night,1/30,[]);
      h.horizonCity?.update(h._aerialCam,h.dayNight.night,1/30);
      h.world.shopSignAtlas?.update(h.renderer,h._aerialCam);
      const fade=signFade();
      const n=h.npc4?.stats?.(),models=JSON.stringify([n?.modelLoads,n?.residentBases,n?.sourceModels,n?.riderModels]);
      const q=queues();quiet=models===lastModels&&!q.landmarks&&!q.assets&&!q.shopSigns&&!q.cityx&&!q.cityxTransitions&&!q.horizon?quiet+1:0;lastModels=models;
      if(ticks>=60&&quiet>=50&&fade.ready)return {ms:wallNow()-start,ticks,ready:true,queues:q,signFade:fade};
      await new Promise(r=>setTimeout(r,20));
    }return {ms:wallNow()-start,ticks,ready:false,queues:queues()};}
    finally{clock.resume();}
  }
  function state() {
    return {applied:applied?structuredClone(applied):null, dayNight:{t:h.dayNight.t},
      weather:{state:h.weather.rendered?.state??null,wetness:WEATHER_WET_U.value,renderedWetness:h.weather.rendered?.wetness??null},
      trees:h.world.trees.getDate(),camera:h._aerialCam?{eye:h._aerialCam.position.toArray(),matrix:h._aerialCam.matrixWorld.toArray(),projection:h._aerialCam.projectionMatrix.toArray(),fov:h._aerialCam.fov}:null,
      tier:h.tier,gpu:h.gpu,profile:h.gfx?.profile??null,paused,hiddenDynamics:[...hidden.keys()].map(o=>o.name||o.type||'player'),clock:clock?.state?.()??null,queues:queues()};
  }
  let streetShots=0;
  const api={version,
    load(json){if(json?.schema!=='hp-golden-scenes/1'||!Array.isArray(json.scenes))throw Error('Invalid scene data');data=structuredClone(json);return api.list();},
    list(){return data?data.scenes.map(s=>({id:s.id,conditions:structuredClone(s.conditions),cameras:Object.fromEntries(Object.keys(s.cameras).map(k=>{const p=pose(s,k),ground=h.gh(p.eye[0],p.eye[2]);p.eye[1]+=ground;p.target[1]+=ground;return[k,p];}))})):[];},
    async apply(sceneId,condKey,camKey){
      if(released)throw Error('Hook released');await ready();
      const s=data?.scenes.find(s=>s.id===sceneId);if(!s)throw Error('Unknown scene: '+sceneId);
      paused=false;clock?.resume?.();h.pinQuality(true);
      const calls=planApply(s,condKey,camKey);
      h.setTime(calls[0].args[0]);h.weather.force(...calls[1].args);wetness=calls[2].args[0];
      h.world.trees.setDate(...calls[3].args);h.weather.update();
      const resetSigns=resetSignSlots(h.world.shopSignAtlas);
      const camera=aim(calls[4].args[0]);applied={sceneId,condKey,camKey,condition:structuredClone(s.conditions[condKey]),camera,resetSigns};
      h.dayNight.update(0,h.pState.pos,h.camera);
      applied.prepare=await prepareStreams();applyFrame=frames;
      return state();
    },
    async settle({timeoutMs=90000, streetTimeoutMs, minFrames=6, stableFrames=3, pause=true}={}){
      const firstStreetShot=streetShots++===0;streetTimeoutMs??=firstStreetShot?900000:600000;
      if(!Number.isSafeInteger(streetTimeoutMs)||streetTimeoutMs<=0)throw Error('Positive integer streetTimeoutMs required');
      await ready();const start=wallNow();let previous='',stable=0,last={calls:0,triangles:0},done=false,finalShadow=false,streetStarted=false;
      const samples=[],street=h.gfx?.street,streetReady={status:street?'WAITING':'N/A',ms:0,fromNavMs:clock?.nativeNow?.()??performance.now(),stats:streetStats(),source:null};
      return new Promise(resolve=>{
        const otherClear=q=>!q.landmarks&&!q.assets&&!q.shopSigns&&!q.cityx&&!q.cityxTransitions&&!q.horizon&&signFade().ready;
        const finish=settled=>{if(done)return;done=true;off();clearTimeout(timer);clearTimeout(streetTimer);clearTimeout(afterStreetTimer);
          if(!settled&&streetReady.status==='WAITING'){Object.assign(streetReady,{status:'FAILED',error:'Other golden queues settlement timeout',ms:wallNow()-start,fromNavMs:clock?.nativeNow?.()??performance.now(),stats:streetStats()});streetReady.source=streetReady.stats?.planSource??null;}
          if(pause){paused=true;clock?.hold?.();}
          resolve({frames:frames-applyFrame,ms:wallNow()-start,settled,...last,samples,queues:queues(),streetReady,signFade:signFade(),phases:['stream','signFade','renderStable']});};
        const streetFailed=error=>{if(done)return;Object.assign(streetReady,{status:'FAILED',error:String(error.message??error),ms:wallNow()-start,stats:streetStats(),fromNavMs:clock?.nativeNow?.()??performance.now()});streetReady.source=streetReady.stats?.frame?.planSource??streetReady.stats?.planSource??null;finish(false);};
        let otherDeadlinePassed=false,afterStreetTimer=null;
        const timer=setTimeout(()=>{otherDeadlinePassed=true;if(!otherClear(queues())||streetReady.status!=='WAITING')finish(false);},Math.min(90000,timeoutMs));
        const streetTimer=street?setTimeout(()=>streetFailed(Error('Street settlement timeout')),streetTimeoutMs):null;
        const off=on('rendered',()=>{
          if(street&&!streetStarted){streetStarted=true;
            if(typeof street.whenSettled!=='function'){streetFailed(Error('Street whenSettled API missing'));return;}
            Promise.resolve().then(()=>street.whenSettled({timeoutMs:streetTimeoutMs})).then(result=>{
              if(done)return;const stats=streetStats(),frame=stats?.frame??stats;
              if(result?.ready!==true||result.source!==frame?.planSource||!settledStreet())throw Error('Street settlement/source mismatch');
              Object.assign(streetReady,{status:'PASS',ms:wallNow()-start,fromNavMs:clock?.nativeNow?.()??performance.now(),source:result.source,stats});
              clearTimeout(streetTimer);
              // The original queues keep their original deadline. If they were
              // already clear at that deadline, bound the final rendered frames too.
              if(otherDeadlinePassed)afterStreetTimer=setTimeout(()=>finish(false),Math.min(90000,timeoutMs));
            }).catch(streetFailed);
          }
          const r=h.renderer.info;last={calls:r.render.calls,triangles:r.render.triangles};
          const stamp=JSON.stringify([last.calls,last.triangles,r.memory.geometries,r.memory.textures]),q=queues();
          samples.push([frames-applyFrame,last.calls,last.triangles,r.memory.geometries,r.memory.textures,q.cityx,q.cityxTransitions]);
          stable=stamp===previous?stable+1:1;previous=stamp;
          const frame=streetStats()?.frame??streetStats();if(frame?.failure){streetFailed(Error(frame.failure.message??frame.failure));return;}
          const clear=otherClear(q)&&!q.street&&streetReady.status!=='WAITING';
          if(clear&&stable>=Math.max(2,stableFrames-1)&&frames-applyFrame>=Math.max(5,minFrames-1)&&!finalShadow){shadowPending=!!h.renderer.shadowMap?.enabled;finalShadow=true;if(shadowPending)return;}
          if(clear&&finalShadow&&!shadowPending&&frames-applyFrame>=Math.max(6,minFrames)&&stable>=Math.max(3,stableFrames))finish(true);
        });
      });
    },
    state,
    // Additional QA controls used by the clip helper and lever probes.
    pause(value=true){paused=!!value;return paused;},
    wetness(value=null){wetness=value;h.weather.update();return WEATHER_WET_U.value;},
    dynamicsVisible(value=false){hideActors=!value;if(value){for(const[o,v]of hidden)o.visible=v;}else hideDynamics();return value;},
    aim(relative,{absolute=false}={}){return aim(relative,absolute);},
    release(){if(released)return;released=true;stopFrames();stopDynamic();for(const[o,visible]of hidden)o.visible=visible;for(const restore of restores.reverse())restore();
      clock?.resume?.();h._aerialCam=saved.aerial;h.camera.copy(saved.camera);h.camOcclusion(saved.occlusion);h.player.group.visible=saved.visible;
      h.setTime(saved.time);h.world.trees.setDate(saved.date.month,saved.date.day);h.weather.force(saved.weather??null,true);WEATHER_WET_U.value=saved.wet;
      delete h.golden;},
  };
  h.golden=api;return api;
}
if (!isInert() && globalThis.window?.__hp) install();
