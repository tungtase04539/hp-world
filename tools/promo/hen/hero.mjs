import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {actorMaterial} from '/js/actor_material.js';
import {actorBlocking} from './blocking.mjs';
import {jawPose} from './expression.mjs';
const normalize=s=>s.replace(/^.*[|:]/,'').replace(/^mixamorig/i,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
const V=()=>new T.Vector3();
export async function loadHen(data,soleSet) {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const models=new Map();
  const load=file=>{
    if(!models.has(file))models.set(file,loader.loadAsync('/__cast/'+file.split('/').map(encodeURIComponent).join('/')));
    return models.get(file);
  };
  const gltf=await load(data.model),group=new T.Group(),body=new T.Group(),model=gltf.scene;
  group.name='Hến';group.userData.dyn=true;group.add(body);body.add(model);
  const bones=new Map();
  model.traverse(o=>{
    if(o.isBone)bones.set(normalize(o.name),o);
    if(o.isMesh){
      o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
      for(const m of [o.material].flat())actorMaterial(m);
    }
  });
  const head=bones.get('head'),hips=bones.get('hips')??bones.get('pelvis');
  if(!head||!hips)throw Error('Hến handoff has no head or hips');
  const front=bones.get('headfront'), box=new T.Box3().setFromObject(body,true);
  const height=box.max.y-box.min.y;
  if(!(height>0))throw Error('Empty Hến body');
  body.scale.setScalar(1.68/height);
  const left=bones.get('leftshoulder')??bones.get('leftarm'),right=bones.get('rightshoulder')??bones.get('rightarm');
  if(front||left&&right){
    const v=front?front.getWorldPosition(V()).sub(head.getWorldPosition(V())):
      left.getWorldPosition(V()).sub(right.getWorldPosition(V())).cross(new T.Vector3(0,1,0));
    if(Math.hypot(v.x,v.z)>.001)body.rotation.y=-Math.atan2(v.x,v.z);
  }
  group.updateMatrixWorld(true);
  const rest=new T.Box3().setFromObject(body,true);
  body.position.y=-rest.min.y;group.updateMatrixWorld(true);
  const rig={group,setHold(){}}, soles=soleSet(rig);
  if(!soles.length)throw Error('Hến has no grounded skinned mesh');
  const blocking=actorBlocking(group,bones,model);
  const setJaw=jawPose(model,head);
  const mixer=new T.AnimationMixer(model), actions=new Map(),restBones=[];
  model.traverse(o=>{if(o.isBone)restBones.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone()]);});
  for(const [key,e] of Object.entries(data.roles)){
    const source=(await load(e.file)).animations[e.index];
    if(!source)throw Error('Missing Hến animation '+key);
    const clip=source.clone();
    clip.tracks=clip.tracks.filter(tr=>{
      const track=T.PropertyBinding.parseTrackName(tr.name);
      const bone=bones.get(normalize(track.nodeName??''));
      if(!bone)return false;
      tr.name=bone.name+'.'+track.propertyName;return true;
    });
    if(!clip.tracks.length)throw Error('Hến clip has no matching bone tracks: '+key);
    actions.set(key,{clip,action:mixer.clipAction(clip)});
  }
  // Keep the real standing shout's weight-bearing legs and torso. The other
  // approved take supplies the cupping gesture, exclusively on the arm chains.
  const armTrack=tr=>/^(?:Left|Right)(?:Shoulder|Arm|ForeArm|Hand)\./i.test(tr.name);
  function partial(key,source,keep) {
    const c=actions.get(source).clip;
    const clip=new T.AnimationClip(key,c.duration,c.tracks.filter(keep));
    return {clip,action:mixer.clipAction(clip)};
  }
  const shoutArms=partial('shout arms','shout',armTrack);
  const lower=tr=>/^(?:Hips|(?:Left|Right)(?:UpLeg|Leg|Foot|ToeBase))\./.test(tr.name);
  const shoutBody=partial('shout standing body','standing',t=>!armTrack(t)&&!lower(t));
  const shoutFeet=partial('shout planted stance','breath',lower);
  const chest=bones.get('spine02'),hipPose=new T.Quaternion(),chestPose=new T.Quaternion();
  let current,origin,cleanHead,bodyAimed;
  return {id:'hen',external:true,rig,group,head,hips,blocking,soles,setJaw,metrics:{},
    start(key){
      setJaw(0);
      if(!actions.has(key))throw Error('Hến handoff lacks '+key);
      mixer.stopAllAction();
      for(const [b,p,q,s] of restBones){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}
      body.position.x=0;body.position.z=0;cleanHead=null;bodyAimed=false;
      current=key==='shout'?shoutArms:actions.get(key);current.action.reset().setEffectiveWeight(1).play();
      if(key==='shout'){shoutBody.action.reset().play();shoutFeet.action.reset().play();}
      mixer.setTime(0);group.updateMatrixWorld(true);
      origin=body.worldToLocal(hips.getWorldPosition(V()));
    },
    sample(key,t,options){
      if(key==='shout'){
        const sound=data.shoutEnvelope?.[Math.round(t*30)]??0;
        const onset=.28*Math.exp(-(((t-.22)/.09)**2));
        setJaw(Math.max(onset,sound));
      }
      body.position.x=0;body.position.z=0;
      if(cleanHead)head.quaternion.copy(cleanHead);
      if(bodyAimed){hips.quaternion.copy(hipPose);chest.quaternion.copy(chestPose);}
      const dur=current.clip.duration;
      let time=t;
      if(key==='sit')time=3.5+t*.63;
      if(key==='nervous')time=.32+t*.40;
      if(key==='whistle')time=1.36+Math.min(t,1.8)*1.30;
      if(key==='breath')time=.70+t*1.59;
      if(key==='shout'){
        time=t<=.20?.05+2.10*t:.47+(t-.2)*.28;
        shoutBody.action.time=1.95+t*.74;
        shoutFeet.action.time=5.1+t*.27;
      }
      if(options.clipTime!=null)time=options.clipTime;
      if(options.settle!=null){
        const idle=actions.get('breath').action;
        idle.play();idle.time=.42;idle.setEffectiveWeight(options.settle);current.action.setEffectiveWeight(1-options.settle);
      }
      current.action.time=key==='walk'||key==='wave'?time%dur:Math.min(dur-.001,Math.max(0,time));
      mixer.update(0);body.updateMatrixWorld(true);
      const displacement=body.worldToLocal(hips.getWorldPosition(V())).sub(origin);
      displacement.y=0;displacement.multiply(body.scale).applyQuaternion(body.quaternion);
      body.position.x-=displacement.x;body.position.z-=displacement.z;
      cleanHead??=new T.Quaternion();cleanHead.copy(head.quaternion);
      if(options.nod && (key==='walk'||key==='sit'))head.rotateX(options.nod*.40);
      group.updateMatrixWorld(true);
      bodyAimed=options.bodyBearing!=null;
      if(bodyAimed){
        hipPose.copy(hips.quaternion);chestPose.copy(chest.quaternion);
        blocking.steadyBody(options.bodyBearing);
      }
    }};
}
