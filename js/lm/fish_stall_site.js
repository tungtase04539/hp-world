// Chợ Sắt, south pavement on Quang Trung. Local +Z is the customer side.
export const FISH_STALLS = Object.freeze([
  {x:-1115.6, z:276.62, yaw:.035, catch:'scad', shade:0x417e77},
  {x:-1119.0, z:276.58, yaw:-.055, catch:'snapper', shade:0xa95139},
  {x:-1122.4, z:276.55, yaw:.065, catch:'shrimp', shade:0x506b89},
].map(Object.freeze));

export const TABLE = Object.freeze({width:1.32, depth:.82, top:.62});
export const BASIN = Object.freeze({x:-.235, z:.01, radius:.383, rim:TABLE.top+.11});
export const STOOL = Object.freeze({x:-.02, z:-.67, top:.38});
export const COOLER = Object.freeze({x:.95, z:.03, width:.55, depth:.43});

export function stallPoint(stall,x,z) {
  const c=Math.cos(stall.yaw),s=Math.sin(stall.yaw);
  return {x:stall.x+c*x+s*z,z:stall.z-s*x+c*z};
}

export function reserveFishStalls({flat, onCarriage, inBuilding, addCollider, obst, R_MAX}) {
  const sites=FISH_STALLS.filter(site=>Math.hypot(site.x,site.z)<=R_MAX && flat(site.x,site.z) &&
    !onCarriage(site.x,site.z) && !inBuilding(site.x,site.z));
  for(const site of sites){
    // Three overlapping discs follow the table edge. The aisle between stalls stays open.
    const discs=[[-.31,0,.41],[0,0,.41],[.31,0,.41],[COOLER.x,COOLER.z,.27],[STOOL.x,STOOL.z,.17]];
    if(site.catch==='snapper')discs.push([-.83,.03,.143]);
    for(const [u,v,r] of discs){
      const {x,z}=stallPoint(site,u,v);
      addCollider(x,z,r);obst.add(x,z,r);
    }
  }
  return sites;
}
