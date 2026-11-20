// CAMKEYS1: sample each flight and every authored upper camera volume.
export function movementPoses(ctx) {
  const poses=[],ts=ctx.b.pend.terraces;
  for(const id of ['S9','S8','S2'])for(const part of ['lower','upper']){
    const t=ts.find(t=>t.id===id+'_'+part),f=t.frame,u=(t.u0+t.u1)/2;
    for(const reverse of [false,true]){
      const row=t.rows[reverse?t.rows.length-3:2],d=(row.d0+row.d1)/2;
      poses.push({id:id+'_'+part+'_'+(reverse?'down':'up'),volume:id,reverse,
        x:f.ox+u*Math.cos(f.th)+d*Math.sin(f.th),y:row.y,z:f.oz-u*Math.sin(f.th)+d*Math.cos(f.th)});
    }
  }
  for(const h of ts.flatMap(t=>t.stairCameras||[]).filter(h=>h.corridor)){
    const [a,b,,d]=h.ring;
    for(const reverse of [false,true]){
      const along=reverse?.7:.3,across=.5,x=a[0]+(b[0]-a[0])*along+(d[0]-a[0])*across,z=a[1]+(b[1]-a[1])*along+(d[1]-a[1])*across;
      poses.push({id:h.id+'_'+(reverse?'back':'forth'),volume:h.id,reverse,x,y:ctx.surfaceY(x,z,h.y0+.3),z});
    }
  }
  return poses;
}
