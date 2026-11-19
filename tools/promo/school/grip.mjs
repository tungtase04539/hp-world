// Share the controller's GRIP1 owner so two drivers never replace the same geometry.
export function drumGrip(T,rig,point,tip,out,driver) {
  const palm=new T.Vector3(...point),direction=new T.Vector3(...tip).sub(palm).normalize();
  driver?.apply(palm,direction);
  return rig.palmWorld('R',out);
}
