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
  ];
}
export function install(h=globalThis.window?.__hp, {assetController=null}={}) {
  if (!qaAllowed() || !h) return null;
  if (h.golden?.version===version) return h.golden;
  let data=null, applied=null, wetness=null, paused=false, frames=0, applyFrame=0, released=false, assetBusy=()=>false;
  const clock=globalThis.__goldenClock, wallNow=clock?.wallNow || Date.now.bind(Date);
  const saved={aerial:h._aerialCam, camera:h.camera.clone(), visible:h.player.group.visible, occlusion:h.camOcclusion(), time:h.dayNight.t,
    date:h.world.trees.getDate(), weather:h.weather.rendered?.state, wet:WEATHER_WET_U.value};
  const restores=[];
  function wrap(obj,key,wrapper) {if(!obj||typeof obj[key]!=='function')return;const fn=obj[key];obj[key]=wrapper(fn);restores.push(()=>{obj[key]=fn;});}
  const visual=fn=>clock?.withVisual?clock.withVisual(fn):fn();
  wrap(h.weather,'update',fn=>function(...args){const w=visual(()=>fn.apply(this,args));if(wetness!==null){WEATHER_WET_U.value=wetness;if(w)w.wetness=wetness;}return w;});
  wrap(h.weather,'visuals',fn=>function(...args){return visual(()=>fn.apply(this,args));});
  wrap(h.scene,'onBeforeRender',fn=>function(...args){return visual(()=>fn.apply(this,args));});
  for(const [obj,keys] of [[h.traffic,['update']],[h.npc4,['update','updateRiders','updateTrafficWalkers']]])
    for(const key of keys)wrap(obj,key,fn=>function(...args){return paused?(key==='update'?obj.stats?.():undefined):fn.apply(this,args);});
  // The base ray helper traverses hidden objects too. Exclude them for this QA
  // session so the deliberately hidden player cannot report a zero-metre hit.
  wrap(h,'pick',fn=>function(...args){
    const changed=[];
    h.scene.traverse(o=>{let visible=true;for(let p=o;p;p=p.parent)visible=visible&&p.visible;
      if(!visible&&typeof o.raycast==='function'){changed.push([o,o.raycast]);o.raycast=()=>{};}});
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
  function queues() {
    const city=h.cityx?.stats?.(),horizon=h.horizonCity?.stats?.();
    const signs=h.world.shopSignAtlas?.stats;
    return {landmarks:h.world.lmProc?.pending||0, assets:!!assetBusy(),
      shopSigns:(signs?.pending||0)+Math.max(0,(signs?.required||0)-(signs?.resident||0)),
      cityx:city?.pending??(!h.cityx&&!h.cityxError&&new URLSearchParams(location.search).get('cityx')==='1'),
      cityxTransitions:(city?.handoff?.transitioning||0)+(city?.retiring||0),
      horizon:horizon?.pending||0, cityxError:h.cityxError||city?.error||null,
      horizonState:horizon?.state??null, landmarkError:h.world.lmProc?.error??null};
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
      visual(()=>h.world.shopSignAtlas?.update(h.renderer,h._aerialCam));
      const n=h.npc4?.stats?.(),models=JSON.stringify([n?.modelLoads,n?.residentBases,n?.sourceModels,n?.riderModels]);
      const q=queues();quiet=models===lastModels&&!q.landmarks&&!q.assets&&!q.shopSigns&&!q.cityx&&!q.cityxTransitions&&!q.horizon?quiet+1:0;lastModels=models;
      if(ticks>=60&&quiet>=50)return {ms:wallNow()-start,ticks,ready:true,queues:q};
      await new Promise(r=>setTimeout(r,20));
    }return {ms:wallNow()-start,ticks,ready:false,queues:queues()};}
    finally{clock.resume();}
  }
  function state() {
    return {applied:applied?structuredClone(applied):null, dayNight:{t:h.dayNight.t},
      weather:{state:h.weather.rendered?.state??null,wetness:WEATHER_WET_U.value,renderedWetness:h.weather.rendered?.wetness??null},
      trees:h.world.trees.getDate(),camera:h._aerialCam?{eye:h._aerialCam.position.toArray(),matrix:h._aerialCam.matrixWorld.toArray(),projection:h._aerialCam.projectionMatrix.toArray(),fov:h._aerialCam.fov}:null,
      tier:h.tier,gpu:h.gpu,profile:h.gfx?.profile??null,paused,clock:clock?.state?.()??null,queues:queues()};
  }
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
      const camera=aim(calls[4].args[0]);applied={sceneId,condKey,camKey,condition:structuredClone(s.conditions[condKey]),camera};
      h.dayNight.update(0,h.pState.pos,h.camera);
      applied.prepare=await prepareStreams();applyFrame=frames;
      return state();
    },
    async settle({timeoutMs=90000, minFrames=6, stableFrames=3, pause=true}={}){
      await ready();const start=wallNow();let previous='',stable=0,last={calls:0,triangles:0},done=false;const samples=[];
      return new Promise(resolve=>{
        const finish=settled=>{if(done)return;done=true;off();clearTimeout(timer);if(pause){paused=true;clock?.hold?.();}
          resolve({frames:frames-applyFrame,ms:wallNow()-start,settled,...last,samples,queues:queues()});};
        const off=on('rendered',()=>{
          const r=h.renderer.info;last={calls:r.render.calls,triangles:r.render.triangles};
          const stamp=JSON.stringify([last.calls,last.triangles,r.memory.geometries,r.memory.textures]),q=queues();
          samples.push([frames-applyFrame,last.calls,last.triangles,r.memory.geometries,r.memory.textures,q.cityx,q.cityxTransitions]);
          stable=stamp===previous?stable+1:1;previous=stamp;
          if(frames-applyFrame>=Math.max(6,minFrames)&&stable>=Math.max(3,stableFrames)&&!q.landmarks&&!q.assets&&!q.shopSigns&&!q.cityx&&!q.cityxTransitions&&!q.horizon)finish(true);
        });
        const timer=setTimeout(()=>finish(false),Math.min(90000,timeoutMs));
      });
    },
    state,
    // Additional QA controls used by the clip helper and lever probes.
    pause(value=true){paused=!!value;return paused;},
    aim(relative,{absolute=false}={}){return aim(relative,absolute);},
    release(){if(released)return;released=true;stopFrames();for(const restore of restores.reverse())restore();
      clock?.resume?.();h._aerialCam=saved.aerial;h.camera.copy(saved.camera);h.camOcclusion(saved.occlusion);h.player.group.visible=saved.visible;
      h.setTime(saved.time);h.world.trees.setDate(saved.date.month,saved.date.day);h.weather.force(saved.weather??null,true);WEATHER_WET_U.value=saved.wet;
      delete h.golden;},
  };
  h.golden=api;return api;
}
if (!isInert() && globalThis.window?.__hp) install();
