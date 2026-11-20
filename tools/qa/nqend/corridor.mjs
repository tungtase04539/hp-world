// NQEND1: production updateCamera over the existing upper walk in both directions.
import {setup,cameraHost} from '../nqcampus/cam_audit.mjs';
import {frame,junctionRoutes} from '../nqlink/graph.mjs';
import {at} from '../../../js/lm/thptnq_geometry.js';
export {setup};
export function corridorPoints(E){
  const [right,left]=junctionRoutes({E},1),f=frame(E.D6);
  const bridge=[.08,.35,.65,.92].map(t=>{const p=at(f,f.L*t,-1.2);return {x:p[0],y:7.08,z:p[1]};});
  return [...left.points,...bridge,...right.points.slice().reverse()];
}
export function corridorAudit(ctx){
  const rows=[];
  for(const reverse of [false,true]){
    const H=cameraHost(ctx),points=corridorPoints(ctx.E);if(reverse)points.reverse();
    H.camera.aspect=ctx.b.k.tier===1?390/844:1280/800;H.camera.updateProjectionMatrix();
    Object.assign(H.cam,{pitch:.25,dist:4,cur:4,snap:true});
    const row={reverse,frames:0,hidden:0,blocked:0,clip:0,minBoom:Infinity,examples:[]};
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.075);
      for(let j=0;j<=steps;j++){
        const f=j/steps,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f,y=ctx.surfaceY(x,z,a.y+(b.y-a.y)*f);
        H.pState.pos.set(x,y,z);H.cam.yaw=Math.atan2(a.x-b.x,a.z-b.z);H.update(1/60);
        const c=H.camera.position,p=H.pState.pos,blocked=ctx.tri.seg(c.x,c.y,c.z,p.x,p.y+1.2,p.z,.05,.15,true,true)>=0&&ctx.tri.seg(c.x,c.y,c.z,p.x,p.y+1.7,p.z,.05,.15,true,true)>=0;
        H.camera.updateMatrixWorld();const m=H.camera.matrixWorld.elements,near=H.camera.near,half=near*Math.tan(H.camera.fov*Math.PI/360),wide=half*H.camera.aspect;
        let clip=false;for(const x of [-wide,wide])for(const y of [-half,half])if(ctx.tri.seg(c.x,c.y,c.z,c.x+m[0]*x+m[4]*y-m[8]*near,c.y+m[1]*x+m[5]*y-m[9]*near,c.z+m[2]*x+m[6]*y-m[10]*near,.001,0,true,true)>=0)clip=true;
        row.frames++;row.hidden+=!!H.cam.hid;row.blocked+=blocked;row.clip+=clip;row.minBoom=Math.min(row.minBoom,H.cam.cur);
        if((H.cam.hid||blocked||clip)&&row.examples.length<12)row.examples.push({i,j,p:p.toArray(),eye:c.toArray(),hidden:!!H.cam.hid,blocked,clip,hall:H.cam.stair?.id});
      }
    }
    rows.push(row);
  }
  return {tier:ctx.b.k.tier,rows};
}
