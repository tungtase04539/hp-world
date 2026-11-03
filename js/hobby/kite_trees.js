// Kite collision volumes derived from the actual planted tree records. A young
// tree must not become the old universal 9 m tall, 7 m wide invisible cylinder.
// Build once at launch; queries allocate nothing. Camera clearance stays separate.
export function createKiteTreeObstacles(system,spot){
  const cells=new Map(),size=8,records=[];
  for(const r of system?.recs||[]){
    if(Math.hypot(r.x-spot.x,r.z-spot.z)>90)continue;
    const k=system.kits[r.kit];if(!k)continue;
    const lift=r.lift||0,base=Math.max(.4,(k.base+lift)*r.sy),top=(k.top+lift)*r.sy;
    const middle=(base+top)*.5,sn=Math.sin(r.yaw||0),cs=Math.cos(r.yaw||0);
    const ox=(r.ox||0)*r.sxz,oz=(r.oz||0)*r.sxz;
    const x=r.x+ox*cs+oz*sn+(r.tiltX||0)*middle,z=r.z-ox*sn+oz*cs+(r.tiltZ||0)*middle;
    const radius=Math.max(.3,k.rad*r.sxz*(r.cs||1))+.45;
    const tree={x,z,y:r.y+middle,ry:(top-base)*.5+.6,radius,top:r.y+top,base:r.y+base,trunkX:r.x,trunkZ:r.z,trunk:Math.max(.08,(k.def?.r0||.18)*r.sxz)+.35};
    records.push(tree);
    for(let ix=Math.floor(Math.min(x-radius,r.x-tree.trunk)/size);ix<=Math.floor(Math.max(x+radius,r.x+tree.trunk)/size);ix++){
      for(let iz=Math.floor(Math.min(z-radius,r.z-tree.trunk)/size);iz<=Math.floor(Math.max(z+radius,r.z+tree.trunk)/size);iz++){
        const key=ix*100003+iz;let list=cells.get(key);if(!list)cells.set(key,list=[]);list.push(tree);
      }
    }
  }
  // @frame
  function topAt(x,y,z){
    const list=cells.get(Math.floor(x/size)*100003+Math.floor(z/size));let top=-Infinity;
    if(list)for(let i=0;i<list.length;i++){
      const r=list[i],dx=x-r.x,dz=z-r.z,dy=(y-r.y)/r.ry;
      const tx=x-r.trunkX,tz=z-r.trunkZ;
      if(dx*dx/(r.radius*r.radius)+dz*dz/(r.radius*r.radius)+dy*dy<=1||y<=r.base+.6&&tx*tx+tz*tz<=r.trunk*r.trunk)top=Math.max(top,r.top);
    }
    return top;
  }
  // @endframe
  return {topAt,records};
}
