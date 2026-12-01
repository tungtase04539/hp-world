// Bearings in the horizontal world plane, after animation, blocking and IK.
import * as T from 'three';

const rigs=new WeakMap(),skulls=new WeakMap();
const v=new T.Vector3(),q=new T.Quaternion(),sphere=new T.Sphere(),view=new T.Frustum(),vp=new T.Matrix4();
function axes(head){
  if(rigs.has(head))return rigs.get(head);
  let hips,torso;
  for(let bone=head.parent;bone;bone=bone.parent){
    if(/^(hips|pelvis)$/i.test(bone.name)){hips=bone;break;}
    if(!torso&&/^(torso|spine02)$/i.test(bone.name))torso=bone;
  }
  if(!head.isBone||!hips?.isBone||!torso?.isBone)throw Error('Incomplete yaw rig at '+head.name);
  const forward=new T.Vector3(0,0,1),front=head.getObjectByName('headfront'),crown=head.getObjectByName('head_end');
  if(front&&crown){
    forward.copy(head.worldToLocal(front.getWorldPosition(v)));
    const up=head.worldToLocal(crown.getWorldPosition(v)).normalize();
    forward.addScaledVector(up,-up.dot(forward)).normalize();
  }
  const rig={head,hips,torso,forward};
  rigs.set(head,rig);
  return rig;
}
function bearing(bone,direction){
  v.copy(direction).applyQuaternion(bone.getWorldQuaternion(q));
  if(Math.hypot(v.x,v.z)<1e-5)throw Error('Undefined horizontal bearing for '+bone.name);
  return Math.atan2(v.x,v.z)*180/Math.PI;
}
const forward=new T.Vector3(0,0,1);
function bearings(head){
  const rig=axes(head);
  return [bearing(head,rig.forward),bearing(rig.hips,forward),bearing(rig.torso,forward)];
}
function backgroundId(head){
  let name='';
  for(let p=head;p;p=p.parent){
    if(p.parent?.name==='npc4_local')return 'bg/'+p.name.replace(/:mesh$/,'');
    if(p.name && !p.isBone && !p.isMesh)name=p.name;
  }
  return 'bg/'+(name||'city')+'#'+head.id;
}
export function sampleYaw(actors,scene,camera){
  const result={},seen=new Set();
  for(const [id,{head}] of Object.entries(actors)){
    result[id]=bearings(head);seen.add(head);
  }
  // Include the city's visible skinned bystanders as well as the credited cast.
  // A sphere around the hips includes partially cropped people. Occluded rigs
  // inside the frustum are conservatively included, too.
  view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  scene.traverseVisible(mesh=>{
    if(!mesh.isSkinnedMesh||!mesh.layers.test(camera.layers))return;
    const skin=mesh.skeleton;
    if(!skulls.has(skin))skulls.set(skin,skin.bones.find(b=>/^head$/i.test(b.name))??null);
    const head=skulls.get(skin);
    if(!head||seen.has(head))return;
    seen.add(head);
    const {hips}=axes(head);
    hips.getWorldPosition(sphere.center);
    sphere.radius=Math.max(1.2,head.getWorldPosition(v).distanceTo(sphere.center)*1.8);
    if(view.intersectsSphere(sphere))result[backgroundId(head)]=bearings(head);
  });
  return result;
}
