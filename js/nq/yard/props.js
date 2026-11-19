import * as THREE from 'three';
import { SITE } from '../site.js';
import { checkTier, measure } from '../kit.js';
import { ceremonyStateAt } from '../shared/ceremony.js';
import { createYardFlag, FLAG_WIDTH, FLAG_HEIGHT, FLAG_TOP_GAP } from './flag.js';
import { createYardDecor } from './decor.js';
import { createYardConfetti } from './confetti.js';

const FULL = Object.freeze(['flag','photo_frame','stage','banner','bunting','stall_a','stall_b','board']);
const REST = Object.freeze(['flag','photo_frame']);
let warnedLandmarkCloth=false;

// Importing this module creates no geometry, canvas, listener, timer or event.
// NQ13 owns the opt-in flag and attachment to the world scene.
export function createYardProps({ tier, now, site = SITE, ceremony, canvas = () => document.createElement('canvas'), boardTexture, lang = 'vi', getState }) {
  checkTier(tier);
  if(typeof now!=='function'||typeof canvas!=='function'||!ceremony?.phases)throw TypeError('nq_yard_options');
  const group=new THREE.Group();group.name='nq_yard';group.visible=false;
  const props=new THREE.Group();props.name='nq_yard_props';
  let flag,decor,confetti,disposed=false,built=false,near=false,farSince=null;
  let frames=0,builds=0,evictions=0,state=null;
  let landmark=null,landmarkGeometry=null,landmarkRange=null,clothStart=0,clothHidden=false,nextLookup=-Infinity;
  function restoreCloth(){
    if(clothHidden){landmarkGeometry.setDrawRange(landmarkRange.start,landmarkRange.count);clothHidden=false;}
  }
  function verifyCloth(geometry){
    const p=geometry?.attributes.position,c=geometry?.attributes.color,index=geometry?.index;
    if(!p||!c||!index||index.count%3)return null;
    // Linear vertex colours measured from the landmark's red cloth/yellow star.
    // FLAGGAME: follow the raised/wider static cloth, retaining the colour and tail checks.
    const top=(site.groundY??2)+site.flagpole.h-FLAG_TOP_GAP;
    const vertex=j=>Math.hypot(p.getX(j)-site.flagpole.x,p.getZ(j)-site.flagpole.z)<=FLAG_WIDTH+.1&&p.getY(j)>=top-FLAG_HEIGHT-.05&&p.getY(j)<=top+.05&&
      ((c.getX(j)>.5&&c.getY(j)<.08&&c.getZ(j)<.08)||(c.getX(j)>.7&&c.getY(j)>.5&&c.getZ(j)<.1));
    let start=index.count;
    while(start>=3&&vertex(index.getX(start-3))&&vertex(index.getX(start-2))&&vertex(index.getX(start-1)))start-=3;
    return index.count-start>=12?start:null;
  }
  function syncCloth(nowMs){
    let root=group;while(root.parent)root=root.parent;
    if(landmark&&(landmark.parent!==root||landmark.geometry!==landmarkGeometry||!root.isScene)){
      restoreCloth();landmark=landmarkGeometry=landmarkRange=null;
    }
    let drawn=built&&near&&!!flag?.mesh&&flag.mesh.material.visible!==false;
    if(drawn)for(let node=flag.mesh;node;node=node.parent)if(!node.visible){drawn=false;break;}
    if(!drawn||!root.isScene){restoreCloth();return;}
    if(!landmark&&nowMs>=nextLookup){
      nextLookup=nowMs+500;
      landmark=root.children.find(mesh=>mesh.name==='lmp_thptnq_flat')??null;
      if(landmark){
        landmarkGeometry=landmark.geometry;const start=verifyCloth(landmarkGeometry);
        if(start!==null){clothStart=start;landmarkRange={...landmarkGeometry.drawRange};}
        else if(!warnedLandmarkCloth){warnedLandmarkCloth=true;console.warn('[nq] landmark flag cloth not found');}
      }
    }
    if(landmarkRange&&!clothHidden){
      landmarkGeometry.setDrawRange(landmarkRange.start,Math.max(0,Math.min(landmarkRange.count,clothStart-landmarkRange.start)));clothHidden=true;
    }
  }
  function release(){
    restoreCloth();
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
      syncCloth(nowMs);
      if(built){if(farSince===null)farSince=nowMs;if(nowMs-farSince>=30000)release();}
      return;
    }
    farSince=null;if(!built)build();group.visible=true;
    state=getState ? getState() : ceremonyStateAt(nowMs,ceremony);
    decor.update(state.decorOn);flag.update(state,nowMs);confetti.update(state,nowMs,distance);syncCloth(nowMs);frames++;
  },visibleKinds:()=>built&&near&&!disposed?(state.decorOn?FULL:REST).slice():[],
  flagY:()=>flag?.flagY()??null,
  colliders:()=>built&&near&&!disposed?decor.colliders():[],
  stats(){
    const particles=confetti?.stats()??{calls:0,triangles:0,count:0,lifeMs:8000,frames:0};
    return {built,frames,builds,evictions,landmarkCloth:landmarkRange?(clothHidden?'hidden':'shown'):'missing',props:group.visible?measure(props):{calls:0,triangles:0},
      confetti:group.visible?particles:{...particles,calls:0,triangles:0,count:0}};
  },
  dispose(){if(disposed)return;disposed=true;near=false;group.visible=false;release();}};
}
