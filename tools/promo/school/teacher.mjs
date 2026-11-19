import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

export function filmPosePlayer(T,model,clip) {
  const mixer=new T.AnimationMixer(model);if(clip){mixer.clipAction(clip).play();mixer.update(0);}
  const pose=[];model.traverse(o=>{if(o.isBone)pose.push([o,o.position.clone(),o.quaternion.clone()]);});
  return time=>{
    // Mixer caches constant tracks; restore its last clean pose before procedural IK.
    for(const [bone,p,q] of pose){bone.position.copy(p);bone.quaternion.copy(q);}
    if(clip)mixer.setTime(time);
    for(const [bone,p,q] of pose){p.copy(bone.position);q.copy(bone.quaternion);}
  };
}

// Same two-bone construction as N1 setHold, adapted to an external film rig.
export function teacherRig(T,group) {
  const bones=[];group.traverse(o=>{if(o.isBone)bones.push(o);});
  const find=name=>bones.find(b=>b.name===name)??bones.find(b=>b.name.replace(/^mixamorig:?/i,'')===name);
  const arms=['Left','Right'].map((side,i)=>[find(side+'Arm'),find(side+'ForeArm'),find(side+'Hand'),i?-1:1]);
  if(arms.some(a=>a.slice(0,3).some(b=>!b)))throw Error('Teacher needs named upper arm, forearm and hand bones: '+bones.map(b=>b.name).join(','));
  const sh=new T.Vector3(),el=new T.Vector3(),hand=new T.Vector3(),target=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3(),wanted=new T.Vector3();
  const q=new T.Quaternion(),parent=new T.Quaternion(),from=new T.Vector3(),to=new T.Vector3(),scale=new T.Vector3();
  const holdQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);
  function aim(bone,child,point){
    bone.getWorldPosition(sh);child.getWorldPosition(el);from.copy(el).sub(sh).normalize();to.copy(point).sub(sh).normalize();
    q.setFromUnitVectors(from,to);bone.parent.getWorldQuaternion(parent);q.premultiply(parent.clone().invert()).multiply(parent);
    bone.quaternion.premultiply(q);bone.updateMatrixWorld(true);
  }
  return {group,n1Status:()=>({loaded:true,lod:'film',compatibility:false}),
    setHold(spec){
      if(!spec)return;group.updateMatrixWorld(true);
      for(const [arm,fore,palm,side] of arms){
        const xyz=side>0?spec.left:spec.right;if(!xyz)continue;
        arm.getWorldPosition(sh);fore.getWorldPosition(el);palm.getWorldPosition(hand);
        const a=sh.distanceTo(el),b=el.distanceTo(hand),origin=sh.clone();
        target.fromArray(xyz);if(!spec.wrist){target.y+=.025;target.z-=.065;}group.localToWorld(target);
        axis.copy(target).sub(sh);const d=Math.max(.01,Math.min(axis.length(),a+b-.005));axis.normalize();
        const along=(a*a-b*b+d*d)/(2*d),high=Math.sqrt(Math.max(0,a*a-along*along));
        group.getWorldQuaternion(parent);bend.set(side,-.8,0).applyQuaternion(parent).addScaledVector(axis,-bend.dot(axis)).normalize();
        wanted.copy(origin).addScaledVector(axis,along).addScaledVector(bend,high);aim(arm,fore,wanted);aim(fore,palm,target);
        group.getWorldQuaternion(q);q.multiply(holdQ);palm.parent.getWorldQuaternion(parent);palm.quaternion.copy(parent.invert().multiply(q));palm.updateMatrixWorld(true);
      }
    },palmWorld(side,out){const bone=arms[side==='L'?0:1][2];bone.getWorldScale(scale);return bone.localToWorld(out.set(0,.065/scale.y,.025/scale.z));},
    armPose(){return arms.map(([arm,fore,palm,side])=>{
      const a=arm.getWorldPosition(new T.Vector3()),e=fore.getWorldPosition(new T.Vector3()),p=palm.getWorldPosition(new T.Vector3());
      return {side:side>0?'L':'R',elbowBendDeg:180-a.clone().sub(e).angleTo(p.clone().sub(e))*180/Math.PI,shoulder:a.toArray(),elbow:e.toArray(),wrist:p.toArray()};
    });},bones:()=>bones.map(b=>b.name)};
}

export async function loadFilmTeacher(hp,url) {
  const T=hp.THREE,gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url),model=gltf.scene,group=new T.Group();
  group.name='promo_teacher_ao_dai';group.userData.dyn=true;group.add(model);hp.scene.add(group);
  const box=new T.Box3().setFromObject(model),height=box.max.y-box.min.y;
  if(!(height>0))throw Error('Empty teacher model');
  const s=1.6/height;model.scale.multiplyScalar(s);model.position.y-=box.min.y*s;
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
  const idle=gltf.animations.find(c=>/idle|rest/i.test(c.name)),animate=filmPosePlayer(T,model,idle);
  group.updateMatrixWorld(true);
  const rig=teacherRig(T,group),planted=[];
  model.traverse(o=>{if(o.isBone&&/Hips|Pelvis|UpLeg|Leg|Foot|Toe/i.test(o.name))planted.push([o,o.position.clone(),o.quaternion.clone()]);});
  return {rig,info:{height:1.6,sourceHeight:height,scale:s,clips:gltf.animations.map(c=>c.name),bones:rig.bones()},
    update(time){animate(time);for(const [b,p,q] of planted){b.position.copy(p);b.quaternion.copy(q);}group.updateMatrixWorld(true);}};
}
