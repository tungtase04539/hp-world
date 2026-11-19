import {setup,cameraHost} from '../nqcampus/cam_audit.mjs';
export {setup,cameraHost};
export function stairSamples(ctx) {
  const out=[];
  for(const hall of Object.values(ctx.E).filter(q=>q.kind==='stair').map(q=>q.id)) {
    const ts=ctx.b.pend.terraces,at=(t,u,d,y)=>({x:t.frame.ox+u*Math.cos(t.frame.th)+d*Math.sin(t.frame.th),y,z:t.frame.oz-u*Math.sin(t.frame.th)+d*Math.cos(t.frame.th)});
    for(const part of ['lower','upper']){
      const t=ts.find(q=>q.id===hall+'_'+part);
      for(const [step,r]of t.rows.entries())for(const lane of [.25,.5,.75])out.push({hall,part,step,lane,...at(t,t.u0+(t.u1-t.u0)*lane,(r.d0+r.d1)/2,r.y)});
      const r=part==='lower'?t.rows[0]:t.rows.at(-1),d=part==='lower'?r.d0-.8:r.d1+.8;
      out.push({hall,part:'approach',step:part,...at(t,(t.u0+t.u1)/2,d,part==='lower'?2.08:r.y)});
    }
    const t=ts.find(q=>q.id===hall+'_landing');
    for(const lane of [.25,.5,.75])out.push({hall,part:'landing',lane,x:t.ring[0][0]*(1-lane)+t.ring[1][0]*lane+(t.ring[3][0]-t.ring[0][0])*.5,z:t.ring[0][1]*(1-lane)+t.ring[1][1]*lane+(t.ring[3][1]-t.ring[0][1])*.5,y:t.rows[0].y});
  }
  return out;
}
export function geometryIssues(ctx,H,hall) {
  const c=H.camera.position,p=H.pState.pos;
  const blocked=ctx.tri.seg(c.x,c.y,c.z,p.x,p.y+1.2,p.z,.05,.15,true,true)>=0&&ctx.tri.seg(c.x,c.y,c.z,p.x,p.y+1.7,p.z,.05,.15,true,true)>=0;
  const host=ctx.E[hall==='S9'?'D8':'D7'],q=ctx.E[hall],a=host.yard_face[0],b=host.yard_face[1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
  const centre=host.poly.reduce((s,p)=>[s[0]+p[0]/host.poly.length,s[1]+p[1]/host.poly.length],[0,0]);
  if((centre[0]-a[0])*-u[1]+(centre[1]-a[1])*u[0]>0){u[0]*=-1;u[1]*=-1;}
  const at=(x,z)=>[(x-a[0])*u[0]+(z-a[1])*u[1],(x-a[0])*-u[1]+(z-a[1])*u[0]],Q=q.poly.map(p=>at(...p)),v=at(c.x,c.z);
  const inside=v[0]>=Math.min(...Q.map(p=>p[0]))+.019&&v[0]<=Math.max(...Q.map(p=>p[0]))-.019&&v[1]>=Math.min(...Q.map(p=>p[1]))-.001&&v[1]<=Math.max(...Q.map(p=>p[1]))+4.001&&c.y<host.eave-.22+2-.05;
  H.camera.updateMatrixWorld();const m=H.camera.matrixWorld.elements,near=H.camera.near,half=near*Math.tan(H.camera.fov*Math.PI/360),wide=half*H.camera.aspect;
  let clip=false;
  for(const x of [-wide,wide])for(const y of [-half,half]){const ex=c.x+m[0]*x+m[4]*y-m[8]*near,ey=c.y+m[1]*x+m[5]*y-m[9]*near,ez=c.z+m[2]*x+m[6]*y-m[10]*near;if(ctx.tri.seg(c.x,c.y,c.z,ex,ey,ez,.001,0,true,true)>=0)clip=true;}
  return {blocked,outside:!inside,clip};
}
export function poseAudit(ctx) {
  const stats={poses:0,hidden:0,blocked:0,short:0,outside:0,clip:0,minBoom:Infinity,examples:[]},halls={};
  for(const dir of ['up','down'])for(const p of dir==='up'?stairSamples(ctx):stairSamples(ctx).reverse())for(const pitch of [-.15,.34,.8,1.25])for(let yaw=0;yaw<8;yaw++) {
    const H=cameraHost(ctx);H.camera.aspect=ctx.b.k.tier===1?932/430:16/9;H.camera.updateProjectionMatrix();H.pState.pos.set(p.x,p.y,p.z);Object.assign(H.cam,{pitch,yaw:yaw*Math.PI/4,dist:13,cur:13,snap:true});H.update(1/60);H.update(1/60);
    const c=H.camera.position,boom=c.distanceTo(H.tgt),hidden=!!H.cam.hid;
    const {blocked,outside,clip}=geometryIssues(ctx,H,p.hall),below=!outside,short=boom<1.1-1e-8;
    stats.poses++;stats.hidden+=hidden;stats.blocked+=blocked;stats.short+=short;stats.outside+=!below;stats.clip+=clip;stats.minBoom=Math.min(stats.minBoom,boom);
    const row=halls[p.hall]??={poses:0,hidden:0,blocked:0};row.poses++;row.hidden+=hidden;row.blocked+=blocked;
    if((hidden||blocked||short||!below||clip)&&stats.examples.length<20)stats.examples.push({...p,dir,pitch,yaw,hidden,blocked,short,below,clip,boom,eye:c.toArray(),feature:ctx.tri.feat[ctx.tri.hit]});
  }
  return {...stats,halls};
}
