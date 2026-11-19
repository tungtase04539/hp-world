// Share the controller's GRIP1 owner so two drivers never replace the same geometry.
export function drumGrip(T,rig,point,tip,out,driver) {
  const palm=new T.Vector3(...point),direction=new T.Vector3(...tip).sub(palm).normalize();
  driver?.apply(palm,direction);
  return rig.palmWorld('R',out);
}

// The school body has finger vertices across GRIP1's hard thumb boundary.
// Blend that region continuously so neighboring triangles cannot tear apart.
export function filmGripVertex(point,side,radius=.015,pinch=false) {
  const sign=side==='L'?-1:1,r=Math.max(.008,Math.min(.03,radius))+.009;
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const v=point.clone(),thumb=point.clone();
  if(v.y>.065){
    const angle=3.65*(1-Math.exp(-(v.y-.065)/(r*1.3))),baseSection=r+sign*v.x;
    const section=baseSection+(Math.max(radius+.004,baseSection)-baseSection)*smooth(.065,.09,v.y);
    v.y=.065+section*Math.sin(angle);v.x=sign*(-r+section*Math.cos(angle));
    if(pinch&&v.z>-.035){v.y+=.012;v.x*=.65;}
  }
  v.x+=sign*r*smooth(.045,.085,point.y);
  const t=smooth(.035,.09,point.y);thumb.x=thumb.x*(1-.85*t)+sign*.015*t;thumb.y=thumb.y*(1-.8*t)+.052*.8*t;thumb.z=thumb.z*(1-.6*t)+.035*.6*t;
  const weight=smooth(.018,.038,-sign*point.x)*(1-smooth(.115,.15,point.y));v.lerp(thumb,weight);
  if(v.length()>.119)v.setLength(.119);return v;
}
