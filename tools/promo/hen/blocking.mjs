import * as T from 'three';

const vec=()=>new T.Vector3();
const world=joint=>joint.getWorldPosition(vec());
const worldQ=joint=>joint.getWorldQuaternion(new T.Quaternion());
function rotateWorld(joint,rotation) {
  const parent=worldQ(joint.parent);
  joint.quaternion.premultiply(parent.clone().invert().multiply(rotation).multiply(parent));joint.updateMatrixWorld(true);
}
const forward=new T.Vector3(0,0,1),upAxis=new T.Vector3(0,1,0);
function limitYaw(joint,yaw,axis=forward){
  const f=axis.clone().applyQuaternion(worldQ(joint)),limit=T.MathUtils.degToRad(1.25);
  const delta=Math.atan2(f.x,f.z)-yaw,offset=Math.atan2(Math.sin(delta),Math.cos(delta));
  const correction=T.MathUtils.clamp(offset,-limit,limit)-offset;
  if(correction)rotateWorld(joint,new T.Quaternion().setFromAxisAngle(upAxis,correction));
}
export function steadyTorso(hips,chest,yaw){
  for(const joint of [hips,chest])limitYaw(joint,yaw);
}

// The city's commute clip twists the pelvis on every step. Keep on-camera walkers
// facing their route and restore their animation before the next live mixer tick.
export function streetWalkers(scene,camera){
  let crowd;
  const saved=[];
  const view=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere();
  return {
    pose(){
      crowd??=scene.getObjectByName('npc4_local');
      view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const group of crowd?.children??[]){
        if(!group.visible||!/^traffic:\d+(?::mesh)?$/.test(group.name))continue;
        const hips=group.getObjectByName('Hips')??group.getObjectByName('hips');
        const chest=group.getObjectByName('Spine02')??group.getObjectByName('torso');
        const head=group.getObjectByName('Head')??group.getObjectByName('head');
        if(!hips||!chest||!head)throw Error('Incomplete background walker '+group.name);
        hips.getWorldPosition(bounds.center);
        bounds.radius=Math.max(1.2,world(head).distanceTo(bounds.center)*1.8);
        if(!view.intersectsSphere(bounds))continue;
        const front=head.getObjectByName('headfront'),crown=head.getObjectByName('head_end');
        const axis=front&&crown?front.position.clone().projectOnPlane(crown.position.clone().normalize()).normalize():forward;
        const heading=forward.clone().applyQuaternion(worldQ(group)),yaw=Math.atan2(heading.x,heading.z);
        for(const joint of [hips,chest,head]){
          saved.push([joint,joint.quaternion.clone()]);
          limitYaw(joint,yaw,joint===head?axis:forward);
        }
      }
    },
    restore(){for(const [joint,q] of saved)joint.quaternion.copy(q);saved.length=0;},
  };
}
function aim(joint,child,target) {
  const start=world(joint);
  const turn=new T.Quaternion().setFromUnitVectors(world(child).sub(start).normalize(),target.clone().sub(start).normalize());
  rotateWorld(joint,turn);
}
export function limb(upper,lower,end,target,pole) {
  const a=world(upper),b=world(lower),c=world(end),orientation=worldQ(end);
  const l1=a.distanceTo(b),l2=b.distanceTo(c),axis=target.clone().sub(a);
  const reach=Math.max(Math.abs(l1-l2)+.001,Math.min(l1+l2-.001,axis.length()));axis.normalize();
  const along=(l1*l1-l2*l2+reach*reach)/(2*reach);
  const radial=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize();
  const elbow=a.clone().addScaledVector(axis,along).addScaledVector(radial,Math.sqrt(Math.max(0,l1*l1-along*along)));
  aim(upper,lower,elbow);aim(lower,end,a.clone().addScaledVector(axis,reach));
  end.quaternion.copy(worldQ(end.parent).invert().multiply(orientation));end.updateMatrixWorld(true);
}
function faceAxes(head,crown,front) {
  const origin=world(head),up=world(crown).sub(origin).normalize(),forward=world(front).sub(origin);
  forward.addScaledVector(up,-up.dot(forward)).normalize();
  return {origin,up,forward,right:up.clone().cross(forward).normalize()};
}
export function actorBlocking(group,bones,model,{dense=false}={}) {
  const get=name=>bones.get(name.replace(/[^a-z0-9]/gi,'').toLowerCase()),head=get('Head'),hips=get('Hips');
  const feet={},palms={},seat=[],rootQ=()=>worldQ(group);
  const bindHips=group.worldToLocal(world(hips)),point=vec();
  for(const side of ['Left','Right']){feet[side]=[];palms[side]={point:vec(),n:0,surface:[]};}
  model.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    const weights=m.geometry.getAttribute('skinWeight'),joints=m.geometry.getAttribute('skinIndex');
    const pos=m.geometry.getAttribute('position');
    for(let i=0;i<pos.count;i++){
      m.getVertexPosition(i,point);m.localToWorld(point);group.worldToLocal(point);
      if(point.y<.048)feet[point.x>0?'Left':'Right'].push([m,i]);
      if(Math.abs(point.x-bindHips.x)<.14&&point.z<bindHips.z-.025&&point.y>bindHips.y-.14&&point.y<bindHips.y+.065)seat.push([m,i]);
      for(let k=0;k<4;k++){
        if(weights.getComponent(i,k)<.85)continue;
        const joint=m.skeleton.bones[joints.getComponent(i,k)],name=joint.name;
        if(name!=='LeftHand'&&name!=='RightHand')continue;
        const palm=palms[name.startsWith('Left')?'Left':'Right'];
        palm.surface.push([m,i]);
        palm.point.add(joint.worldToLocal(group.localToWorld(point.clone())));palm.n++;
      }
    }
  });
  for(const side of ['Left','Right']){
    if(!palms[side].n||!feet[side].length)throw Error('Missing hand or shoe surface '+side);
    palms[side].point.divideScalar(palms[side].n);
  }
  if(!seat.length)throw Error('Missing seated contact surface');
  const sparsify=rows=>dense?rows:rows.filter((_,i)=>i%Math.max(1,Math.floor(rows.length/65))===0);
  const chair=sparsify(seat);for(const side of ['Left','Right'])feet[side]=sparsify(feet[side]);
  function low(points) {
    let y=Infinity;
    for(const [m,i] of points){m.getVertexPosition(i,point);m.localToWorld(point);y=Math.min(y,point.y);}
    return y;
  }
  return {
    steadyBody(yaw){
      // Keep the clip's pitch, roll and stride. Allow 1.25 degrees of hip and
      // upper-spine yaw either side of the mark, before aiming the face and hands.
      steadyTorso(hips,get('Spine02'),yaw);
    },
    plantFeet(heightAt){
      const gaps={},sides=['Left','Right'];
      const gap=side=>{
        let min=Infinity;
        for(const [m,i] of feet[side]){
          m.getVertexPosition(i,point);m.localToWorld(point);
          min=Math.min(min,point.y-heightAt(point.x,point.z));
        }
        return min;
      };
      for(let pass=0;pass<5;pass++){
        for(const side of sides){
          const error=gap(side);
          if(Math.abs(error)>.00025){
            const upper=get(side+'UpLeg'),knee=get(side+'Leg'),ankle=get(side+'Foot');
            const pole=world(knee).sub(world(upper)),target=world(ankle);
            target.y-=error;limb(upper,knee,ankle,target,pole);
          }
          gaps[side]=gap(side);
        }
        if(Math.max(...Object.values(gaps).map(Math.abs))<.0006)break;
        const high=Math.max(gaps.Left,gaps.Right);
        if(pass<4&&high>.0006){group.position.y-=high+.0005;group.updateMatrixWorld(true);}
      }
      return gaps;
    },
    restHand(side){
      const sign=side==='Left'?1:-1,hand=get(side+'Hand');
      const fingers=this.palm(side).sub(world(hand)).normalize(),down=new T.Vector3(-sign*.06,-1,.07).normalize().applyQuaternion(rootQ());
      rotateWorld(hand,new T.Quaternion().setFromUnitVectors(fingers,down));
      this.reach(side,group.localToWorld(new T.Vector3(sign*.255,.68,.055)));
    },
    facePalm(side,localNormal,normal,weight=1,inward=0){
      const down=new T.Vector3(0,-1,0),across=down.clone().cross(normal).normalize();
      const facing=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,down,normal));
      if(inward)facing.premultiply(new T.Quaternion().setFromAxisAngle(across,inward));
      const localX=new T.Vector3(0,1,0).cross(localNormal).normalize(),localY=localNormal.clone().cross(localX);
      const bind=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(localX,localY,localNormal));
      facing.multiply(bind.invert());
      const hand=get(side+'Hand');
      hand.quaternion.slerp(worldQ(hand.parent).invert().multiply(facing),weight);
      hand.updateMatrixWorld(true);
    },
    handEdge(side,direction){
      let furthest=-Infinity;
      const edge=vec();
      for(const [m,i] of palms[side].surface){
        m.getVertexPosition(i,point);m.localToWorld(point);
        const d=point.dot(direction);
        if(d>furthest){furthest=d;edge.copy(point);}
      }
      return edge;
    },
    surface(side){return palms[side].surface.map(([m,i])=>{const v=vec();m.getVertexPosition(i,v);return m.localToWorld(v);});},
    palm(side){return get(side+'Hand').localToWorld(palms[side].point.clone());},
    reach(side,target,bend){
      const hand=get(side+'Hand'),offset=hand.localToWorld(palms[side].point.clone()).sub(world(hand));
      const pole=(bend?new T.Vector3().fromArray(bend):new T.Vector3(side==='Left'?.72:-.72,-.78,-.22)).applyQuaternion(rootQ());
      limb(get(side+'Arm'),get(side+'ForeArm'),hand,target.clone().sub(offset),pole);
    },
    face(yaw,pitch,weight=1){
      const axes=faceAxes(head,get('head_end'),get('headfront'));
      const wanted=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
      const delta=new T.Quaternion().setFromUnitVectors(axes.forward,wanted);
      rotateWorld(head,new T.Quaternion().slerp(delta,weight));
    },
    mouth(gesture,intensity){
      const {origin,up,forward,right}=faceAxes(head,get('head_end'),get('headfront'));
      for(const side of gesture==='shout'?['Left','Right']:['Left']){
        const sign=side==='Left'?1:-1,hand=get(side+'Hand');
        const palm=hand.localToWorld(palms[side].point.clone()).sub(world(hand));
        const target=origin.clone().addScaledVector(up,.063-.22*(1-intensity))
          .addScaledVector(forward,.120).addScaledVector(right,sign*(gesture==='shout'?.078:.026)).sub(palm);
        const pole=right.clone().multiplyScalar(sign*.86).addScaledVector(up,-.64).addScaledVector(forward,.12);
        limb(get(side+'Arm'),get(side+'ForeArm'),hand,target,pole);
      }
    },
    sit(x,floor,z,seatHeight){
      const h=world(hips);
      group.position.x+=x-h.x;group.position.z+=z-h.z;
      // The trousers and shoes share skin weights with the thighs and shins.
      // Re-measure their surfaces after bending the legs, including at ground level.
      for(let pass=0;pass<5;pass++){
        group.position.y+=floor+seatHeight-low(chair);group.updateMatrixWorld(true);
        for(const side of ['Left','Right']){
          const sign=side==='Left'?1:-1,ankle=get(side+'Foot');
          const lift=world(ankle).y-low(feet[side]);
          const offset=new T.Vector3(sign*(seatHeight<.2?.19:.13),0,seatHeight<.2?.51:.39).applyQuaternion(rootQ());
          const target=new T.Vector3(x+offset.x,floor+lift,z+offset.z);
          const pole=new T.Vector3(sign*.26,.86,.91).applyQuaternion(rootQ());
          limb(get(side+'UpLeg'),get(side+'Leg'),ankle,target,pole);
        }
        if(Math.max(Math.abs(floor+seatHeight-low(chair)),Math.abs(floor-low(feet.Left)),Math.abs(floor-low(feet.Right)))<.001)break;
      }
      return {seatContact:low(chair),leftSole:low(feet.Left),rightSole:low(feet.Right)};
    },
  };
}

// The HENFILM1 captain has an eleven-joint city rig and shoes weighted to the shins.
export function captainSeat(rig){
  const m=rig.mesh,seat=[],feet=[[],[]],p=vec(),indices=m.geometry.attributes.skinIndex;
  const count=m.geometry.attributes.position.count;
  for(let i=0;i<count;i++){
    const q=p.fromBufferAttribute(m.geometry.attributes.position,i);
    if(indices.getX(i)===0 && q.y<.9)seat.push(i);
    if(q.y<.145)feet[q.x>0?0:1].push(i);
  }
  if(!seat.length||feet.some(f=>!f.length))throw Error('Captain support surfaces missing');
  function low(ids){
    let min=Infinity;
    for(const i of ids){m.getVertexPosition(i,p);m.localToWorld(p);min=Math.min(min,p.y);}
    return min;
  }
  const legs=[[rig.legL,rig.shinL],[rig.legR,rig.shinR]].map(([thigh,shin])=>{
    const ankle=shin.children.find(c=>!c.isMesh&&!c.isBone);
    if(!ankle)throw Error('Missing captain ankle');
    return [thigh,shin,ankle];
  });
  return (x,y,z)=>{
    const g=rig.group,q=g.getWorldQuaternion(new T.Quaternion());
    g.position.y+=y-low(seat);g.updateMatrixWorld(true);
    for(let i=0;i<2;i++){
      const side=i===0?1:-1,[upper,lower,ankle]=legs[i];
      const goal=new T.Vector3(side*.17,0,.53).applyQuaternion(q).add(new T.Vector3(x,y,z));
      const pole=new T.Vector3(side*.25,.98,.38).applyQuaternion(q);
      for(let j=0;j<7;j++){
        goal.y=world(ankle).y+y-low(feet[i]);limb(upper,lower,ankle,goal,pole);
        if(Math.abs(low(feet[i])-y)<.0005)break;
      }
    }
    return {seatContact:low(seat),leftSole:low(feet[0]),rightSole:low(feet[1])};
  };
}
