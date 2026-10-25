// Polygon push-out against the currently registered detail tile set only.
export function resolveTileCollisions(stores, p, radius=.45) {
  const seen=new Set();
  for(const buildings of stores.collision.values()) for(const b of buildings) {
    if(b.id&&seen.has(b.id))continue;if(b.id)seen.add(b.id);
    if(p.y!=null && (p.y>b.y+b.height+radius || p.y<b.y-2))continue;
    let inside=false,best=Infinity,qx=0,qz=0;
    for(const pts of [b.footprint,...b.holes||[]])for(let i=0,j=pts.length-1;i<pts.length;j=i++) {
      const [ax,az]=pts[j],[bx,bz]=pts[i];
      if((az>p.z)!==(bz>p.z) && p.x<(bx-ax)*(p.z-az)/(bz-az)+ax)inside=!inside;
      const dx=bx-ax,dz=bz-az,len=dx*dx+dz*dz;
      const t=len?Math.max(0,Math.min(1,((p.x-ax)*dx+(p.z-az)*dz)/len)):0;
      const x=ax+t*dx,z=az+t*dz,d=(p.x-x)**2+(p.z-z)**2;
      if(d<best){best=d;qx=x;qz=z;}
    }
    const distance=Math.sqrt(best);
    if(inside || distance<radius) {
      let dx=p.x-qx,dz=p.z-qz;
      if(distance<1e-8){dx=1;dz=0;} else {dx/=distance;dz/=distance;}
      if(inside){dx=-dx;dz=-dz;}
      p.x=qx+dx*(radius+.001);p.z=qz+dz*(radius+.001);
    }
  }
}
