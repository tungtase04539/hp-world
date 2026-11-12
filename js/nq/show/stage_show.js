import * as THREE from 'three';
import {makeHumanoid} from '../../character.js';
import {checkTier,createTracker} from '../kit.js';

// Original keyframes: side entry, two rows, an arc, a bow, then side exit.
// Coordinates are in the hall's 4 m deep by 8 m wide stage, facing +X.
const TIMES = [0,4,8,20,32,44,52,56,60];
const FORMATIONS = [
  [[.9,2.65],[1.95,2.65],[3,2.65],[.9,9.35],[1.95,9.35],[3,9.35]],
  [[1.2,3.3],[1.2,6],[1.2,8.7],[2.8,3.3],[2.8,6],[2.8,8.7]],
  [[1.25,3.5],[1.25,6],[1.25,8.5],[2.75,3.5],[2.75,6],[2.75,8.5]],
  [[1.6,3.1],[1.05,5.9],[1.6,8.9],[2.9,3.8],[2.5,6.1],[2.9,8.2]],
  [[1.05,3.8],[1.55,6.1],[1.05,8.2],[2.5,3.1],[2.95,5.9],[2.5,8.9]],
  [[1.25,3.5],[1.25,6],[1.25,8.5],[2.75,3.5],[2.75,6],[2.75,8.5]],
  [[2.5,3.1],[1.7,4.2],[1.3,5.4],[1.3,6.6],[1.7,7.8],[2.5,8.9]],
  [[2.5,3.1],[1.7,4.2],[1.3,5.4],[1.3,6.6],[1.7,7.8],[2.5,8.9]],
  [[3,2.65],[1.95,2.65],[.9,2.65],[3,9.35],[1.95,9.35],[.9,9.35]]
];
const clamp = (value,lo,hi) => Math.max(lo,Math.min(hi,value));
const smooth = value => value*value*(3-2*value);

export function poseAt(i,tSec) {
  if(!Number.isInteger(i)||i<0||i>=6||!Number.isFinite(tSec))throw new TypeError('nq_invalid_pose');
  const t=clamp(tSec,0,60);
  let key=0;
  while(key<TIMES.length-2&&t>TIMES[key+1])key++;
  const mix=smooth(clamp((t-TIMES[key])/(TIMES[key+1]-TIMES[key]),0,1));
  const a=FORMATIONS[key][i],b=FORMATIONS[key+1][i];
  const dancing=smooth(clamp((t-4)/4,0,1))*smooth(clamp((52-t)/4,0,1));
  const beat=Math.sin((t-8)*Math.PI*1.6+i*.45),bow=smooth(clamp((t-52)/2,0,1))*smooth(clamp((56-t)/2,0,1));
  return {
    x:a[0]+(b[0]-a[0])*mix,y:.8+.045*dancing*Math.abs(beat),z:a[1]+(b[1]-a[1])*mix,yaw:Math.PI/2+(i%2?.14:-.14)*dancing*(1+.4*beat),
    armL:dancing*(.85+.45*beat),armR:-dancing*(.85-.45*beat),
    armLx:-.5*dancing*Math.cos(beat*1.4),armRx:-.5*dancing*Math.cos(beat*1.4+1.6),
    foreL:-.2-.7*dancing*(.5+.5*beat),foreR:-.2-.7*dancing*(.5-.5*beat),
    legL:.28*dancing*beat,legR:-.28*dancing*beat,
    torso:.38*bow,head:.04*dancing*beat
  };
}

export function buildStageShow({tier=1,blobs=tier>=2}={}) {
  checkTier(tier);
  if(typeof blobs!=='boolean')throw new TypeError('nq_invalid_blobs');
  const group=new THREE.Group(),tracker=createTracker(),dancers=[];
  group.name='nq_student_show';group.visible=false;
  let disposed=false;
  try {
    const skins=[0xe2b48c,0xd8a579,0xc99065,0xe8bc96,0xd5a17b,0xc58b63];
    for(let i=0;i<6;i++) {
      const rig=makeHumanoid({shirt:0xf7f5ed,shorts:0x253853,shortsLong:true,backpack:null,hat:null,skin:skins[i],hair:0x292522});
      tracker.own(rig.mesh.geometry);tracker.own(rig.mesh.skeleton);
      tracker.own(rig.blob.geometry);tracker.own(rig.blob.material);
      rig.blob.visible=blobs;
      rig.group.name='nq_student_'+i;
      rig.group.traverse(node=>{node.castShadow=false;node.receiveShadow=false;});
      group.add(rig.group);dancers.push(rig);
    }
    function update(state,tSec) {
      if(disposed)return;
      group.visible=state==='show';
      if(!group.visible)return;
      for(let i=0;i<dancers.length;i++) {
        const rig=dancers[i],pose=poseAt(i,tSec);
        rig.group.position.set(pose.x,pose.y,pose.z);rig.group.rotation.y=pose.yaw;
        rig.armL.rotation.z=pose.armL;rig.armR.rotation.z=pose.armR;
        rig.armL.rotation.x=pose.armLx;rig.armR.rotation.x=pose.armRx;
        rig.foreL.rotation.x=pose.foreL;rig.foreR.rotation.x=pose.foreR;
        rig.legL.rotation.x=pose.legL;rig.legR.rotation.x=pose.legR;
        rig.torso.rotation.x=pose.torso;rig.head.rotation.z=pose.head;
      }
      group.updateMatrixWorld(true);
    }
    return {group,update,dispose(){
      if(disposed)return;disposed=true;
      group.visible=false;group.parent?.remove(group);group.clear();
      // Body/depth materials are module singletons owned by character.js.
      tracker.dispose();dancers.length=0;
    }};
  } catch(error) {group.clear();tracker.dispose();throw error;}
}
