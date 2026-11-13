import * as THREE from 'three';
import { SITE } from '../site.js';
import { checkTier, measure } from '../kit.js';
import { ceremonyStateAt } from '../shared/ceremony.js';
import { createYardFlag } from './flag.js';
import { createYardDecor } from './decor.js';
import { createYardConfetti } from './confetti.js';

const FULL = Object.freeze(['flag','photo_frame','stage','banner','bunting','stall_a','stall_b','board']);
const REST = Object.freeze(['flag','photo_frame']);

// Importing this module creates no geometry, canvas, listener, timer or event.
// NQ13 owns the opt-in flag and attachment to the world scene.
export function createYardProps({ tier, now, site = SITE, ceremony, canvas = () => document.createElement('canvas'), boardTexture, lang = 'vi', getState }) {
  checkTier(tier);
  if(typeof now!=='function'||typeof canvas!=='function'||!ceremony?.phases)throw TypeError('nq_yard_options');
  const group=new THREE.Group();group.name='nq_yard';group.visible=false;
  const props=new THREE.Group();props.name='nq_yard_props';
  let flag,decor,confetti,disposed=false,built=false,near=false,farSince=null;
  let frames=0,builds=0,evictions=0,state=null;
  function release(){
    if(!built)return;
    let failure;
    for(const item of [flag,decor,confetti])try{item.dispose();}catch(error){failure??=error;}
    group.clear();props.clear();flag=decor=confetti=null;built=false;evictions++;
    if(failure)throw failure;
  }
  function build(){
    try{
      flag=createYardFlag({tier,site,canvas});
      decor=createYardDecor({tier,site,canvas,boardTexture,lang});
      confetti=createYardConfetti({tier,site});
      props.add(flag.mesh,decor.group);group.add(props,confetti.mesh);built=true;builds++;
    }catch(error){flag?.dispose();decor?.dispose();confetti?.dispose();group.clear();props.clear();flag=decor=confetti=null;throw error;}
  }
  return {group,update(playerPos,nowMs=now()){
    if(disposed)return;
    const x=Array.isArray(playerPos)?playerPos[0]:playerPos?.x;
    const z=Array.isArray(playerPos)?playerPos[2]:playerPos?.z;
    const distance=Math.hypot(x-site.yard.centre.x,z-site.yard.centre.z);
    near=Number.isFinite(distance)&&distance<=150;
    if(!near){
      group.visible=false;
      if(built){if(farSince===null)farSince=nowMs;if(nowMs-farSince>=30000)release();}
      return;
    }
    farSince=null;if(!built)build();group.visible=true;
    state=getState ? getState() : ceremonyStateAt(nowMs,ceremony);
    decor.update(state.decorOn);flag.update(state,nowMs);confetti.update(state,nowMs,distance);frames++;
  },visibleKinds:()=>built&&near&&!disposed?(state.decorOn?FULL:REST).slice():[],
  flagY:()=>flag?.flagY()??null,
  colliders:()=>built&&near&&!disposed?decor.colliders():[],
  stats(){
    const particles=confetti?.stats()??{calls:0,triangles:0,count:0,lifeMs:8000,frames:0};
    return {built,frames,builds,evictions,props:group.visible?measure(props):{calls:0,triangles:0},
      confetti:group.visible?particles:{...particles,calls:0,triangles:0,count:0}};
  },
  dispose(){if(disposed)return;disposed=true;near=false;group.visible=false;release();}};
}
