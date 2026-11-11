import {registerWarm} from './warmup.js';
import {createWarmRandom,withWarmRandom,warmPlayerVariant} from '../warmup.js';

let serial=0;
/** Compile-only owners. No representative is attached to the live world and
 * the live player's private mount/animation state is never touched. */
export function installLateWarm({hp,scene=hp?.scene,profile}={}) {
  if(!scene||!hp?.player)return {ready:Promise.resolve(),owners:[]};
  const prefix=`gbfxa.${++serial}`,profiles=[profile.id??profile],remove=[],owners=[],random=createWarmRandom();let index=0;
  const sync=fn=>withWarmRandom(random,fn);
  const register=(object,targets=['scene'],material=object.material)=>{
    if(!material)return;
    remove.push(registerWarm({id:`${prefix}.${index++}`,object,material,targets,profiles,random}));
  };
  const ready=(async()=>{
    const {createFishMeshes}=await import('../hobby/fish_mesh.js');
    const fish=sync(()=>createFishMeshes({...hp,scene,tier:hp.tier}));owners.push(fish);
    // Match createFishMeshes.prewarm: low tiers request only the screen path.
    const fishTargets=hp.tier>=2?['scene','screen']:['screen'];
    for(const root of [fish.root,fish.rod])root.traverse(object=>{if(object.isSprite||object.isLine)register(object,fishTargets);});
    // The bounded legacy warmer can expire while the initial player body is
    // loading. Reuse its detached real skeleton/helmet API after current ready.
    let current;do{current=hp.player.ready;await current;}while(current!==hp.player.ready);
    const player=sync(()=>warmPlayerVariant(hp.player,{mounted:true,castShadow:hp.tier>=2}));owners.push(player);
    player.traverse(object=>{if(object.isMesh)register(object);});
    // Waypoint tint is allocated on its first visible frame. Warm that real
    // instanced layout on a detached clone; leave the live icon untouched.
    // discover.js owns the unnamed renderOrder=1000, depth-test-free icon.
    let icons;scene.traverse(object=>{if(object.isInstancedMesh&&object.renderOrder===1000&&object.material?.isMeshBasicMaterial&&object.material.depthTest===false)icons=object;});
    if(icons){const tinted=sync(()=>icons.clone(false));sync(()=>tinted.setColorAt(0,icons.material.color));owners.push(tinted);register(tinted);}
  })();
  return {ready,owners,dispose(){for(const unregister of remove)unregister();}};
}
