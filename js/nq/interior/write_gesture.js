// BOARDWRITE1 (19/11/2026, chủ dự án: "động tác viết bảng cũng có vấn đề"): writing at the classroom blackboard.
// Pure path (room metres, no THREE): the chalk tip runs along text lines ON the board plane; the right palm is
// driven by the rig hold solver to tip + normal*CHALK, so the chalk (a small held prop) bridges palm and board.
import {createGripDriver} from '../shared/grip.js'; // GRIP1
export const CHALK=.06,SLIDE=.03;                 // chalk length out of the fist (palm contact -> tip)
export const WRITE_TIMING=Object.freeze({blend:.2,line:1.7,stroke:1.35});
const LINES=[.16,.05,-.06],SPAN=.42,LIFT=.02;
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
// board: {x0,x1,y0,y1,z,normal:[nx,0,nz]} writable rectangle on the plane z (normal points into the room).
// spot: where the writer stands; right: unit vector of the writer's right hand along the board.
export function writingSpot(board,point,distance=.47){
  const x=Math.max(board.x0+.35,Math.min(board.x1-.35,point.x));
  return {x,z:board.z+board.normal[2]*distance,yaw:Math.atan2(-board.normal[0],-board.normal[2])};
}
// Chalk tip (on the plane, or lifted LIFT off it between strokes) at time t since the gesture began.
export function chalkTip(board,spot,t,shoulderY=1.40){
  const right=[board.normal[2],0,-board.normal[0]]; // facing -normal; actor +Z forward, right hand = -X local
  const line=Math.floor(t/WRITE_TIMING.line)%LINES.length,u=(t%WRITE_TIMING.line)/WRITE_TIMING.stroke;
  const writing=u<=1,s=writing?u:1-(u-1)*(WRITE_TIMING.stroke/(WRITE_TIMING.line-WRITE_TIMING.stroke));
  const along=-.12+SPAN*s+(writing?.012*Math.sin(t*Math.PI*2*5.5):0); // small letter strokes
  const y=Math.max(board.y0+.12,Math.min(board.y1-.1,shoulderY+LINES[line]+(writing?.012*Math.sin(t*Math.PI*2*3.7+1):0)));
  const off=writing?0:LIFT;
  return [spot.x+right[0]*along+board.normal[0]*off,y,board.z+right[2]*along+board.normal[2]*off];
}
export function palmFor(board,tip){return [tip[0]+board.normal[0]*CHALK,tip[1]-.01,tip[2]+board.normal[2]*CHALK];}
export function blendWeight(t,end=Infinity){return smooth(Math.min(t,end-t>=0?end-t:0)/WRITE_TIMING.blend);}
// Board rectangle from a classroom cell (rect 'blackboard' + its matte part), room metres.
export function boardRect(cell){
  const r=cell?.rects?.find(q=>q.key==='blackboard'),m=cell?.parts?.blackboard?.find(q=>q.m==='matte');
  if(!r||!m||r.o?.rot)return null;const x=r.x+m.p[0],y=(r.o?.y??0)+m.p[1];
  // +0.03: the chalk texture face (rooms/classroom.js chalkFace) sits 3 cm proud of the matte box.
  return Object.freeze({x0:x-m.s[0]/2+.05,x1:x+m.s[0]/2-.05,y0:y-m.s[1]/2+.05,y1:y+m.s[1]/2-.05,z:r.z+m.p[2]+m.s[2]/2+.03,normal:Object.freeze([0,0,1])});
}
// Live gesture on a rig with setHold/palmWorld (N1 or procedural). tick(dt,active) returns false once blended out.
export function createWriteGesture({THREE,rig,board,spot,floorY,scene}){
  // Lines follow the live right shoulder height so short and tall bodies write within reach.
  const shoulderBone=rig.armR??rig.group.getObjectByName?.('RightArm'),sh=new THREE.Vector3();
  const hold={right:[0,0,0]},v=new THREE.Vector3(),palm=new THREE.Vector3(),dir=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const grip=createGripDriver(rig.gripRig??rig,'R',{radius:.006,pinch:true,alignForearm:false,roll:-Math.PI/2}),gripPalm=new THREE.Vector3(),gripDir=new THREE.Vector3(); // GRIP1
  let t=0,end=Infinity,rest=null,chalk=null,state={weight:0,tip:null,target:null,reach:NaN};
  function dispose(){grip.release();rig.setHold?.(null);chalk?.removeFromParent();chalk?.geometry.dispose();chalk?.material.dispose();chalk=null;}
  function tick(dt,active){
    t+=dt;if(end===Infinity&&!active)end=t+WRITE_TIMING.blend;
    if(t>=end){dispose();return false;}
    const w=blendWeight(t,end);
    if(!rest){rig.group.updateMatrixWorld(true);if(!rig.palmWorld('R',palm))return true;rest=rig.group.worldToLocal(palm.clone());}
    if(!state.shoulderY){rig.group.updateMatrixWorld(true);state.shoulderY=shoulderBone?shoulderBone.getWorldPosition(sh).y:floorY+1.40*rig.group.scale.y;}
    const target=chalkTip(board,spot,Math.max(0,t-WRITE_TIMING.blend),state.shoulderY);
    rig.group.updateMatrixWorld(true);rig.group.worldToLocal(v.fromArray(palmFor(board,target))).lerpVectors(rest,v,w);v.toArray(hold.right);hold.grip=1;rig.setHold(hold); // GRIP1: both encodings are safe.
    if(!chalk){chalk=new THREE.Mesh(new THREE.BoxGeometry(.012,CHALK+.015,.012),new THREE.MeshStandardMaterial({color:0xf4f1e6,roughness:.9}));chalk.name='nq_chalk';chalk.userData.noCull=true;scene?.add(chalk);}
    if(!rig.palmWorld('R',palm))return true;
    dir.fromArray(target).sub(palm).normalize();gripPalm.copy(palm);gripDir.copy(dir);
    if(rig.gripFrame){rig.gripFrame.localToWorld(gripPalm);gripDir.transformDirection(rig.gripFrame.matrixWorld);} // GRIP1: yard board uses its own frame.
    grip.apply(gripPalm,gripDir);rig.palmWorld('R',palm);
    dir.fromArray(target).sub(palm);const reach=dir.length();dir.normalize();
    // The chalk slides up to SLIDE in the pinch so its tip, not the palm, meets the board.
    const L=Math.max(CHALK-SLIDE,Math.min(CHALK+SLIDE,reach));
    // GRIP1: retain a rear section inside the pinch even at the short arm's slide limit.
    const length=Math.max(CHALK+.015,L+.02);chalk.scale.y=length/(CHALK+.015);
    chalk.visible=w>.5;chalk.position.copy(palm).addScaledVector(dir,L-length/2);chalk.quaternion.setFromUnitVectors(up,dir);
    state={weight:w,tip:palm.clone().addScaledVector(dir,L).toArray(),target,reach,palm:palm.toArray(),t,shoulderY:state.shoulderY};return true;
  }
  return {tick,dispose,state:()=>state,chalk:()=>chalk};
}
