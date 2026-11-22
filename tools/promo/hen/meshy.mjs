import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {actorMaterial} from '/js/actor_material.js';
import {actorBlocking} from './blocking.mjs';
import {motherGrip} from './expression.mjs';

const loader=new GLTFLoader(),sources=new Map(),cast=new Map();
const v=new T.Vector3(),world=b=>b.getWorldPosition(new T.Vector3());

function tintShirt(mesh,height){
  const geometry=mesh.geometry.clone(),mask=[],attr=geometry.attributes.position;
  for(let i=0;i<attr.count;i++){
    const y=attr.getY(i)/height;
    mask.push(T.MathUtils.smoothstep(y,.40,.53)*(1-T.MathUtils.smoothstep(y,.76,.84)));
  }
  geometry.setAttribute('shirt',new T.Float32BufferAttribute(mask,1));
  mesh.geometry=geometry;
  const mat=mesh.material,base=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.onBeforeCompile=function(shader,renderer){
    base.call(this,shader,renderer);
    shader.vertexShader='attribute float shirt; varying float shirtMix;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nshirtMix=shirt;');
    shader.fragmentShader='varying float shirtMix;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       float yellow=smoothstep(.015,.19,min(diffuseColor.r,diffuseColor.g)-diffuseColor.b);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.30,.58)*dot(diffuseColor.rgb,vec3(.25,.65,.10)),shirtMix*yellow);`);
  };
  mat.customProgramCacheKey=()=>key+'-boat-blue-shirt';
}

export async function loadPlayer(id,spec,entry,sourceLoader=loader){
  if(cast.has(id))return cast.get(id);
  const url=entry.url??('/__cast/'+entry.file);
  if(!sources.has(url))sources.set(url,sourceLoader.loadAsync(url));
  const gltf=await sources.get(url),model=clone(gltf.scene),group=new T.Group(),body=new T.Group();
  group.name=spec.name+'-'+id;group.userData.dyn=true;group.add(body);body.add(model);
  const bones=new Map(),meshes=[];
  model.traverse(o=>{
    if(o.isBone)bones.set(o.name.replace(/[^a-z0-9]/gi,'').toLowerCase(),o);
    if(o.isSkinnedMesh){
      meshes.push(o);o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;
      o.material=actorMaterial(o.material.clone());
      if(spec.tint)tintShirt(o,spec.height);
    }
  });
  const head=bones.get('head'),hips=bones.get('hips');
  const front=world(bones.get('headfront')).sub(world(head));
  body.rotation.y=-Math.atan2(front.x,front.z);
  group.updateMatrixWorld(true); // initialise the cloned skin’s inverse bind before measuring it
  const box=new T.Box3().setFromObject(body,true);
  body.scale.setScalar(spec.height/(box.max.y-box.min.y));
  body.position.y=-box.min.y*body.scale.y;
  group.updateMatrixWorld(true);
  const blocking=actorBlocking(group,bones,model,{dense:true}),soles=[];
  for(const m of meshes){
    for(let i=0;i<m.geometry.attributes.position.count;i++){
      if(m.localToWorld(m.getVertexPosition(i,v)).y<.12)soles.push([m,i]);
    }
  }
  if(!soles.length)throw Error('Missing shoe skin for '+id);
  let clip=T.AnimationClip.findByName(gltf.animations,entry.animation);
  if(!clip)throw Error('Missing '+entry.animation+' on '+id);
  const mixer=new T.AnimationMixer(model);
  let action=mixer.clipAction(clip).play();
  // Restore the sampled skin before every IK pass, even when two frames hold
  // the same key. The mixer optimises away tracks whose values have not changed.
  const joints=[...bones.values()].map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
  const bind=group.worldToLocal(world(hips));
  function sample(time){
    for(const {b,p,q,s} of joints){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}
    action.time=T.MathUtils.clamp(time,0,clip.duration-.001);mixer.update(0);
    for(const {b,p,q,s} of joints){p.copy(b.position);q.copy(b.quaternion);s.copy(b.scale);}
    body.position.x=0;body.position.z=0;group.updateMatrixWorld(true);
    const root=group.worldToLocal(world(hips));
    body.position.x=bind.x-root.x;body.position.z=bind.z-root.z;group.updateMatrixWorld(true);
  }
  const grip=id==='mother'?motherGrip(model,new T.Vector3(-.574,-.165,-.802)):null;
  function select(name,source=gltf.animations){
    if(clip.name!==name){
      const next=T.AnimationClip.findByName(source,name);
      if(!next)throw Error('Missing '+name+' on '+id);
      action.stop();clip=next;action=mixer.clipAction(clip).reset().play();
      actor.clip=clip.name;
    }
    return clip.duration;
  }
  const actor={id,grip,meshy:spec.name,clip:entry.animation,group,head,hips,bones,blocking,soles,sample,select,animations:gltf.animations,metrics:{}};
  cast.set(id,actor);
  return actor;
}
