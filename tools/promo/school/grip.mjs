// N1 has no finger bones. Its mirrored palm normals are +/-X and its fingers run +Y.
export function drumGrip(T,rig,point,tip,out) {
  const hand=rig.group.getObjectByName('RightHand'),fore=rig.group.getObjectByName('RightForeArm');
  if(!hand||!fore)return rig.palmWorld('R',out);
  const z=new T.Vector3(...tip).sub(new T.Vector3(...point)).normalize();
  const y=new T.Vector3(...point).sub(fore.getWorldPosition(new T.Vector3()));
  y.addScaledVector(z,-y.dot(z));if(y.lengthSq()<.01)y.set(0,1,0).addScaledVector(z,-z.y);y.normalize();
  const x=new T.Vector3().crossVectors(y,z).normalize();y.crossVectors(z,x).normalize();
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)),parent=new T.Quaternion();
  const offset=new T.Vector3(-.023,.098,0),wrist=new T.Vector3(...point).sub(offset.clone().applyQuaternion(q));
  rig.setHold({right:rig.group.worldToLocal(wrist).toArray(),wrist:true,grip:1});
  hand.parent.getWorldQuaternion(parent);hand.quaternion.copy(parent.invert().multiply(q));hand.updateMatrixWorld(true);
  const scale=hand.getWorldScale(new T.Vector3());
  return hand.localToWorld(out.copy(offset).divide(scale));
}
