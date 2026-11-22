// Hold an authored stance on the original full NPC4 skin, before individual arm blocking.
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
    if(o.isBone)bones.set(o.name.replace(/[^a-z0-9]/gi,'').toLowerCase(),o);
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
  const mother=variant==='P1_l0_f0',mixer=new T.AnimationMixer(model);
  const clip=T.AnimationClip.findByName(animations,mother?'Serve':'Idle');
  if(!clip)throw Error('Missing standing pose for '+variant);
  const idle=mixer.clipAction(clip).play();
  // Before Serve raises her arms the mother's shoes are level, 27 cm apart.
  mixer.setTime(mother ? .10 : 1.60);
  const stance=[...bones.values()].map(b=>[b,b.quaternion.clone()]);
  const grip=mother?motherGrip(model):null;
  const walk=animations.find(a=>/^walk$/i.test(a.name));
  return {group,head,blocking,grip,sit(){},stride(t){
      if(!walk)throw Error('No city walking clip for '+variant);
      idle.stop();const action=mixer.clipAction(walk).play();
      action.time=t%walk.duration;mixer.update(0);group.updateMatrixWorld(true);
    },animate(){
      for(const [bone,q] of stance)bone.quaternion.copy(q);
      group.updateMatrixWorld(true);
    },
    setHold(hold){
      if(!hold)return;
      for(const [key,side] of [['left','Left'],['right','Right']]){
        if(hold[key])blocking.reach(side,group.localToWorld(v().fromArray(hold[key])));
      }
    }};
}
