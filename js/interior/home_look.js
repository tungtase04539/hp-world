export const HOME_LOOK_VERSION = 1;

// I1 publishes the page library. Home borrows one adapter lease per entry;
// neither this bridge nor an I1 session owns that library's lifetime.
export async function createHomeLook(game,{signal}={}){
  let materialPort=null,profile=null,reason=null,disposed=false;
  const local=code=>{reason=code;};
  try{
    const h=game.i1Materials;
    const snapshot=h?.snapshot?.();
    const library=h?.library;
    profile=library?.profile??snapshot?.profile??null;
    if(h?.availability==='materials_disabled')local('materials_disabled');
    else if(h?.availability==='gfx_profile_unavailable')local('gfx_profile_unavailable');
    else if(h?.availability!=='shared'||!library||snapshot?.disposed)local('unavailable');
    else if(game.i1Client?.current?.()!==true)local('no_session');
    else if(!/^T(?:[0-3]|2M)$/.test(profile)||Number(profile==='T2M'?2:profile.slice(1))!==(game.tier??1)||snapshot?.profile!=null&&snapshot.profile!==profile)local('profile_tier_mismatch');
    else if(!signal?.aborted){
      const {createHomeMaterialPort}=await import('./home_material_port.js');
      if(!signal?.aborted)materialPort=await createHomeMaterialPort({library,profile,signal});
    }
  }catch{local('adapter_failed');}
  if(signal?.aborted){materialPort?.dispose();materialPort=null;disposed=true;reason??='unavailable';}
  const availability=materialPort?'shared':'local';
  return Object.freeze({version:HOME_LOOK_VERSION,materialPort,availability,
    stats:()=>({availability,profile,reason,disposed,port:materialPort?.stats()??null}),
    dispose(){if(disposed)return;disposed=true;materialPort?.dispose();},
  });
}
