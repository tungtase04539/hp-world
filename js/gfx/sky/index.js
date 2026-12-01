import { createClouds } from './clouds.js';
import { createCloudShadow } from './cloud_shadow.js';
import { createSky2 } from './sky2.js';
import { sunDirectionAt } from './tod.js';
import { SKY_DATA } from './sky_data.js';

/** Inert until called. XB4H owns legacy removal, the fixed env RT, lights, fog,
 * exposure, bloom and date selection; this installer adds only its own dome. */
export function installSky2({renderer,scene,profile='T0',textures,texManifest,registerWarm,seed=1}={}){
  if(!scene?.add)throw Error('installSky2 requires a scene');
  const clouds=createClouds({profile,textures,texManifest,seed});let sky2,cloudShadow;
  try{sky2=createSky2({profile,clouds,registerWarm});cloudShadow=createCloudShadow({clouds,profile});scene.add(sky2.mesh);}catch(error){sky2?.dispose();clouds.dispose();throw error;}
  const patches=[cloudShadow.patch];let disposed=false;
  const info=()=>({profile:typeof profile==='string'?profile:profile.id,clouds:clouds.info(),sky:sky2.info(),patches:patches.map(p=>({id:p.id,cacheKey:p.cacheKey})),disposed});
  const diagnostic={info};if(typeof window!=='undefined'&&window.__hp?.gfx)window.__hp.gfx.sky=diagnostic;
  const ready=clouds.ready.then(()=>sky2.prepare(renderer));
  return {sky2,clouds,cloudShadow,patches,ready,info,
    update(frame){if(disposed)throw Error('Sky2 install disposed');const normalized={...frame,sunDir:frame.sunDir??sunDirectionAt(frame.hours,frame.doy??SKY_DATA.datePins.default)};clouds.update(normalized);cloudShadow.update(normalized);sky2.update(normalized);},
    dispose(){if(disposed)return;disposed=true;sky2.dispose();clouds.dispose();if(typeof window!=='undefined'&&window.__hp?.gfx?.sky===diagnostic)delete window.__hp.gfx.sky;},
  };
}
