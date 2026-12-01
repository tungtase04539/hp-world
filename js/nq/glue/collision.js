export function colliderCircles(colliders) {
  return colliders.map(c=>{
    const x=c.ring.reduce((sum,p)=>sum+p[0],0)/c.ring.length, z=c.ring.reduce((sum,p)=>sum+p[1],0)/c.ring.length;
    return {x,z,r:Math.max(...c.ring.map(p=>Math.hypot(p[0]-x,p[1]-z)))};
  });
}

// Runtime props never enter the host's precompiled world collider grid.
export function pushOut(pos, colliders, radius=.4) {
  for(const {ring} of colliders) {
    let inside=false, nearest=null;
    const area=ring.reduce((sum,a,i)=>{const b=ring[(i+1)%ring.length];return sum+a[0]*b[1]-b[0]*a[1];},0);
    for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
      const a=ring[j], b=ring[i], dx=b[0]-a[0], dz=b[1]-a[1], length=dx*dx+dz*dz;
      if((a[1]>pos.z)!==(b[1]>pos.z)&&pos.x<(b[0]-a[0])*(pos.z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
      const t=Math.max(0,Math.min(1,((pos.x-a[0])*dx+(pos.z-a[1])*dz)/length));
      const x=a[0]+t*dx,z=a[1]+t*dz,d=Math.hypot(pos.x-x,pos.z-z);
      if(!nearest||d<nearest.d)nearest={x,z,d,nx:(area>0?dz:-dz)/Math.sqrt(length),nz:(area>0?-dx:dx)/Math.sqrt(length)};
    }
    if(nearest&&(inside||nearest.d<radius)) {
      const nx=inside||nearest.d===0?nearest.nx:(pos.x-nearest.x)/nearest.d, nz=inside||nearest.d===0?nearest.nz:(pos.z-nearest.z)/nearest.d;
      pos.x=nearest.x+nx*(radius+.001);pos.z=nearest.z+nz*(radius+.001);
    }
  }
}
