// Use the shipped full NPC4 skins and their own Idle animation. The wardrobe and face are baked together.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {actorMaterial} from '/js/actor_material.js';
import {motherGrip} from './expression.mjs';
import {actorBlocking} from './blocking.mjs';

export async function residentRig(variant,height){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const {scene:model,animations}=await loader.loadAsync('/assets/npc4_'+variant+'.glb');
  const group=new T.Group(),body=new T.Group(),bones=new Map();
  group.add(body);body.add(model);
  model.traverse(o=>{
    if(o.isBone)bones.set(o.name.toLowerCase(),o);
    if(o.isMesh){
      o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
      for(const m of [o.material].flat())actorMaterial(m);
    }
  });
  const v=()=>new T.Vector3(),head=bones.get('head'),face=bones.get('headfront').getWorldPosition(v()).sub(head.getWorldPosition(v()));
  body.rotation.y=-Math.atan2(face.x,face.z);
  const box=new T.Box3().setFromObject(body,true);body.scale.setScalar(height/(box.max.y-box.min.y));
  const rest=new T.Box3().setFromObject(body,true);body.position.y=-rest.min.y;group.updateMatrixWorld(true);
  const blocking=actorBlocking(group,bones,model);
  const mixer=new T.AnimationMixer(model),clip=T.AnimationClip.findByName(animations,'Idle');
  if(!clip)throw Error('Missing live idle for '+variant);
  mixer.clipAction(clip).play();
  const grip=variant==='P1_l0_f0'?motherGrip(model):null;
  return {group,head,blocking,grip,sit(){},animate(_dt,_speed,t){mixer.setTime(t%clip.duration);group.updateMatrixWorld(true);},
    setHold(hold){
      if(!hold)return;
      for(const [key,side] of [['left','Left'],['right','Right']]){
        if(hold[key])blocking.reach(side,group.localToWorld(v().fromArray(hold[key])));
      }
    }};
}
