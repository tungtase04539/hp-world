import * as THREE from 'three';
import { gfx2On,gfx2Profile } from './gfx2.js';
import { createSeason } from './season.js';
import { createTreeSeason,patchTreeMaterial } from './tree_season.js';
import { WEATHER_SURFACE_U } from '../../weather.js';
import { createGrass,createLawnSampler } from './grass.js';
import { createLitter } from './litter.js';
import { createTreeBatch } from './tree_batch.js';
// Runtime hooks intentionally remain small. Nothing is allocated when veg is off.
export function installVegGfx2({scene,ctx,trees,groups,mat,depthMat,impMat,atlas,cellRect,applySeason}={}) {
  if(!gfx2On('veg'))return null;
  const {profile}=gfx2Profile(),season=createSeason(),recs=trees.recs;
  const state=createTreeSeason({THREE,recs,season,groups});
  const U={uVegNight:WEATHER_SURFACE_U.night,uVegWeatherWind:{value:1},uVegWeatherLight:{value:1}};
  const legacy=Array.from({length:24},(_,i)=>{const r=cellRect(i);return [r.u0,r.v0,r.u1,r.v1];});
  for(const [m,options] of [[mat,{}],[depthMat,{depth:true}],[impMat,{impostor:true}]])patchTreeMaterial(m,{THREE,profile,atlas,legacy,uniforms:U,...options});
  const batch=createTreeBatch({THREE,scene,groups,recs,material:mat,depthMaterial:depthMat,profile});
  const disposeSeason=state.dispose;
  state.dispose=()=>{batch?.dispose();disposeSeason();};
  let manualBloom=null,published=null,grass=null,litter=null;
  const api={season,write:state.write,bloom:()=>manualBloom||season.bloom(),
    setDate(m,d=15){manualBloom=null;season.setPreview(`${Math.max(1,Math.min(12,Math.round(m)))}-${Math.max(1,Math.min(31,Math.round(d)))}`);applySeason();},
    setSeason(value){if(typeof value==='number'){manualBloom=[Math.max(0,Math.min(1,value)),Math.max(0,Math.min(1,value))];season.setPreview(season.dateKey().slice(5));}else{manualBloom=null;season.setPreview(value);}applySeason();},
    getDate(){const d=season.date();return {...d,share:api.bloom().map(x=>+x.toFixed(3))};},
    preview(value){manualBloom=null;season.setPreview(value);applySeason();},
    stats(){return {trees:recs.length,seasonTicks:state.stats().seasonTicks,grassInstances:grass?.mesh?.count||0,grassTris:grass?.stats().triangles||0,litterInstances:litter?.mesh?.count||0,profile};},
    update(camera,nowMs){
      season.tick();const rain=WEATHER_SURFACE_U.rain.value;
      const weather=globalThis.window?.__hp?.weather?.current?.state;
      U.uVegWeatherWind.value=rain>.95?2.2:rain>.1?1.4:weather==='clear'?.6:1;
      U.uVegWeatherLight.value=rain>.1||weather==='fog'?.5:1;
      grass?.update(camera.position.x,camera.position.z);litter?.update(camera.position.x,camera.position.z,globalThis.window?.__hp?.dayNight?.t||0);
      const hp=globalThis.window?.__hp;if(hp&&hp!==published){hp.gfx=hp.gfx||{};hp.gfx.veg={season,preview:api.preview,stats:api.stats};published=hp;}
    },
    submit(camera,renderer){batch?.update(camera,renderer);},
    attachUnderstory(g,l){grass=g;litter=l;},state};
  api.ready = ['T3','T2','T2M'].includes(profile) ? createLawnSampler({world:ctx,scene,recs}).then(sample=>{
    grass=createGrass({profile,season,sample,groundHeight:ctx.groundHeight});
    litter=createLitter({profile,recs,season,sample,groundHeight:(x,z)=>{const hp=globalThis.window?.__hp;return (ctx.groundHeight?.(x,z)??2)+(hp?.world?.roadNet?.surfaceAt?.(x,z)||0);}});
    for(const system of [grass,litter])if(system.mesh)scene.add(system.mesh);
  }).catch(error=>console.warn('[veg understory]',error)) : Promise.resolve();
  season.onChange(()=>{manualBloom=null;applySeason();});trees.gfx2=api;
  return api;
}
