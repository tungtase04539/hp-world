import { createWetState } from './wetness.js';
import { createPuddles } from './puddles.js';
import { createSsrLite } from './ssr_lite.js';
import { createFog2Pass } from './fog2.js';
import { createLightning } from './lightning.js';

/** Dormant until XB4H calls it. The caller attaches owned objects/passes/patches. */
export function installWeather2({renderer,scene,camera,profile,library,lightGrid,lampIndex,textures,texManifest,shoreTexture,uvScale,registerWarm,seed=0}={}) {
 profile=typeof profile==='string'?profile:profile?.id??'T0';
 const wet=createWetState(),ssr=createSsrLite({renderer,profile}),puddles=createPuddles({profile,wet,textures,texManifest,lampIndex,ssr,library});
 const fog=createFog2Pass({profile,shoreTexture,uvScale,lightGrid}),lightning=createLightning({profile,seed,textures,texManifest});
 const patches=fog?.riverFogVertexPatch?[fog.riverFogVertexPatch]:[],fog2Pass=fog?.isPass?fog:null,removers=[];
 if(library)for(const entry of puddles.xb3Chunks)library.registerChunk(entry.slot,entry);
 if(registerWarm)for(const [id,material,target]of [['ssr',ssr.material,'post'],['fog',fog2Pass?.material,'post'],['wisps',fog2Pass?.wisps?.material,'scene'],['bolt',lightning.object?.material,'scene']])if(material)removers.push(registerWarm({id:'xb4d:'+id+':'+profile,material,targets:[target],profiles:[profile]}));
 let updates=0,disposed=false,lastFlash={flash:0,skyAdd:0,azimuth:0,hemiMul:1,boltVisible:false},diagnostic;
 function update(frame={}) {
  if(disposed)return lastFlash;
  const current={...frame,camera:frame.camera??camera};wet.update(frame.realDt??frame.dt??0,frame.weather);puddles.update(current);ssr.setCamera(current.camera);fog?.update(current);lastFlash=lightning.update(current);updates++;return lastFlash;
 }
 const info=()=>({profile,wet:wet.state(),puddles:puddles.info(),ssr:ssr.info(),fog:fog?.info()??null,lightning:lightning.info(),patches:patches.map(p=>p.id),objectsAttached:false,sceneProvided:!!scene});
 const stats=()=>({updates,ssrCaptures:ssr.info().captures,fogDrawCalls:fog2Pass?1:0,wispDrawCalls:fog2Pass?.wisps?.object.count?1:0,boltDrawCalls:lightning.object?.visible?1:0});
 diagnostic={info,stats};if(typeof window!=='undefined'&&window.__hp?.gfx)window.__hp.gfx.weather=diagnostic;
 return {wet,puddles,ssr,fog2Pass,lightning,patches,ready:Promise.all([puddles.ready,lightning.ready]),update,info,stats,dispose(){if(disposed)return;disposed=true;for(const remove of removers)if(typeof remove==='function')remove();puddles.dispose();ssr.dispose();fog?.dispose();lightning.dispose();if(typeof window!=='undefined'&&window.__hp?.gfx?.weather===diagnostic)delete window.__hp.gfx.weather;}};
}
