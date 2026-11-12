import {registerWarm} from './warmup.js';

let serial=0;
/** Compile-only owners. No representative is attached to the live world and
 * the live player's private mount/animation state is never touched. */
export function installLateWarm({hp,scene=hp?.scene,profile}={}) {
  if(!scene||!hp?.player)return {ready:Promise.resolve(),owners:[]};
  const prefix=`gbfxa.${++serial}`,profiles=[profile.id??profile],remove=[],owners=[];let index=0;
  const ready=(async()=>{
    const [{createWarmRandom,withWarmRandom,warmPlayerVariant},{createFishMeshes},{createDepthProxy}]=await Promise.all([import('../warmup.js'),import('../hobby/fish_mesh.js'),import('./shadow/cache.js')]);
    const random=createWarmRandom(),sync=fn=>withWarmRandom(random,fn);
    const mapped=['T3','T2'].includes(profile.id??profile);
    const register=(object,targets=['scene'],material=object.material)=>{
      if(!material)return;
      remove.push(registerWarm({id:`${prefix}.${index++}`,object,material,targets,profiles,random}));
    };
    const fish=sync(()=>createFishMeshes({...hp,scene,tier:hp.tier}));owners.push(fish);
    // Match createFishMeshes.prewarm: low tiers request only the screen path.
    const fishTargets=hp.tier>=2?['scene','screen']:['screen'];
    for(const root of [fish.root,fish.rod])root.traverse(object=>{if(object.isSprite||object.isLine)register(object,fishTargets);});
    // The bounded legacy warmer can expire while the initial player body is
    // loading. Reuse its detached real skeleton/helmet API after current ready.
    let current;do{current=hp.player.ready;await current;}while(current!==hp.player.ready);
    const player=sync(()=>warmPlayerVariant(hp.player,{mounted:true,castShadow:hp.tier>=2}));owners.push(player);
    const registerDepth=object=>{
      if(!mapped||!object.isMesh||!object.castShadow)return;
      const depth=sync(()=>createDepthProxy(object));
      register(depth.proxy);remove.push(depth.dispose);
    };
    player.traverse(object=>{
      if(!object.isMesh)return;register(object);
      registerDepth(object);
    });
    // The bounded world warmer can release its NPC char1 representatives.
    // Retain depth owners from that same factory, not the procedural player
    // fallback, whose custom depth key has a different packed suffix.
    if(mapped&&hp.npc4?.warmupVariants){
      let characters;
      try{characters=await hp.npc4.warmupVariants({sync});}
      catch(error){
        // External NPC models can be absent in a procedural-fallback session.
        // Preserve every other warm owner; decoding and non-404 failures still
        // reject readiness, as do missing code, kit textures and other inputs.
        const response=error?.response;
        if(response?.status!==404||!(/\/assets(?:_lite)?\/npc4_P[12]_l0_f0\.glb(?:\?|$)/i).test(response.url??''))throw error;
        console.warn('[gfx/late_warm] optional NPC model unavailable',error);
        characters=[];
      }
      for(const character of characters){owners.push(character);character.traverse(registerDepth);remove.push(()=>character.userData.hpWarmReleaseGeometry?.());}
    }
    // Waypoint tint is allocated on its first visible frame. Warm that real
    // instanced layout on a detached clone; leave the live icon untouched.
    // discover.js owns the unnamed renderOrder=1000, depth-test-free icon.
    let icons;scene.traverse(object=>{if(object.isInstancedMesh&&object.renderOrder===1000&&object.material?.isMeshBasicMaterial&&object.material.depthTest===false)icons=object;});
    if(icons){const tinted=sync(()=>icons.clone(false));sync(()=>tinted.setColorAt(0,icons.material.color));owners.push(tinted);register(tinted);}
  })();
  return {ready,owners,dispose(){for(const unregister of remove)unregister();}};
}
