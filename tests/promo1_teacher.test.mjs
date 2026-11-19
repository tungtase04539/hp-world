await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {teacherRig,filmPosePlayer}=await import('../tools/promo/school/teacher.mjs');

function actor(scale,yaw){
  const group=new T.Group(),model=new T.Group();group.position.set(-209,2.08,269);group.rotation.y=yaw;group.add(model);model.scale.setScalar(scale);
  for(const side of ['Left','Right']){
    const arm=new T.Bone(),fore=new T.Bone(),hand=new T.Bone();arm.name=side+'Arm';fore.name=side+'ForeArm';hand.name=side+'Hand';
    arm.position.set(side==='Left'?.18:-.18,1.36,0);fore.position.y=-.29;hand.position.y=-.26;model.add(arm);arm.add(fore);fore.add(hand);
  }
  return teacherRig(T,group);
}
test('external teacher hands reach both flower grips with scaled bones and rotated actors',()=>{
  for(const scale of [.94,1,1.06])for(const yaw of [0,1.3,-1.8]){
    const rig=actor(scale,yaw),targets={left:[.035,1.08,.32],right:[-.035,1.08,.32],grip:0};rig.setHold(targets);
    for(const [side,key] of [['L','left'],['R','right']]){
      const actual=rig.palmWorld(side,new T.Vector3()),wanted=rig.group.localToWorld(new T.Vector3(...targets[key]));
      assert.ok(actual.distanceTo(wanted)<.001,'actual palm must attach to the bouquet: '+actual.distanceTo(wanted));
    }
  }
});
test('missing teacher arm bones fail closed before a T-pose can be rendered',()=>{
  assert.throws(()=>teacherRig(T,new T.Group()),/needs named upper arm/);
});
test('constant animation tracks restore the waiting pose after an IK override and a clock reset',()=>{
  const group=new T.Group(),bone=new T.Bone();bone.name='RightArm';group.add(bone);
  const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.2);
  const clip=new T.AnimationClip('Idle',2,[new T.QuaternionKeyframeTrack('RightArm.quaternion',[0,2],[...q.toArray(),...q.toArray()])]);
  const animate=filmPosePlayer(T,group,clip);animate(1);
  for(const time of [1,0,.5]){bone.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),1.4);animate(time);assert.ok(bone.quaternion.angleTo(q)<1e-6);}
});
