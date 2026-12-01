// Metres, radians. Follow the existing photo frame's inward-facing orientation.
// Wave is the only N1-compatible emote. Let its 2s play and .22s Idle
// crossfade finish before the shutter; clap would replace the uniformed rig.
export const CLASS_PHOTO_POSE=Object.freeze({emote:1,settleSeconds:2.5});
function basis(site) {
  let yaw=site.photo.yaw*Math.PI/180;
  if(Math.sin(yaw)*(site.yard.centre.x-site.photo.x)+Math.cos(yaw)*(site.yard.centre.z-site.photo.z)<0)yaw+=Math.PI;
  return {yaw,s:Math.sin(yaw),c:Math.cos(yaw)};
}
export function classPhotoSlots(site) {
  const {yaw,s,c}=basis(site),slots=[];
  // Back row clears the 2.1m photo-frame collider by .35m.
  for(let row=0;row<2;row++)for(let col=0;col<6;col++){
    const lateral=(col-2.5)*.65,front=row===0?2.1:1.4;
    slots.push({x:site.photo.x+lateral*c+front*s,y:(site.groundY??2)+(row?.35:0),z:site.photo.z-lateral*s+front*c,yaw});
  }
  return slots;
}
export function classPhotoCamera(site,aspect=16/9) {
  const {s,c}=basis(site),fov=50;
  // Wave/clap bounds: .65m sideways, .45m forward, plus 10% at every aspect.
  const distance=Math.max(5.2,((5*.65/2+.65)*1.1)/(Math.tan(fov*Math.PI/360)*Math.max(.1,aspect))+.8);
  return {x:site.photo.x+s*(1.75+distance),y:(site.groundY??2)+1.6,z:site.photo.z+c*(1.75+distance),
    target:{x:site.photo.x+s*1.75,y:(site.groundY??2)+1.3,z:site.photo.z+c*1.75},fov,aspect,distance};
}
