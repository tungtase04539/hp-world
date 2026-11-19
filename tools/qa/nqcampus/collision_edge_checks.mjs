// NQCOLLIDE8: pressure every authored drop edge through production movement.
import {pointIn} from './cam_audit.mjs';

export function dropEdgeChecks(p,{seconds=2,dt=1/60}={}) {
  const {ctx,host}=p,rows=[],failures=[];
  const collision=ctx.world.landmarkCollision,original=collision.rescue;let rescues=0;
  collision.rescue=(...args)=>{const moved=original(...args);if(moved)rescues++;return moved;};
  try {
    for(const t of ctx.world.decks.terraces)for(let edge=0;edge<t.ring.length;edge++){
      const a=t.ring[edge],b=t.ring[(edge+1)%t.ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(length<.1)continue;
      const tx=(b[0]-a[0])/length,tz=(b[1]-a[1])/length;
      for(const fraction of [.1,.3,.5,.7,.9]){
        const x=a[0]+(b[0]-a[0])*fraction,z=a[1]+(b[1]-a[1])*fraction;
        let nx=-tz,nz=tx;if(pointIn(t.ring,x+nx*.02,z+nz*.02)){nx=-nx;nz=-nz;}
        const start={x:x-nx*.02,z:z-nz*.02,y:0};
        for(const ref of [...new Set(t.rows.map(r=>r.y))]){
          start.y=ctx.surfaceY(start.x,start.z,ref);
          if(Math.abs(start.y-ref)>.01||collision.hits(start,.45).length)continue;
          if(ctx.surfaceY(x+nx*.05,z+nz*.05,ref)>=ref-1.2)continue;
          const resolved={...start};host.resolveAll(resolved,.45);
          if(Math.hypot(resolved.x-start.x,resolved.z-start.z)>1e-7)continue;
          for(const tangent of [-.75,0,.75])for(const run of [false,true]){
            host.place(start);host.input.forward=1;host.input.right=0;host.input.run=run;
            host.cam.yaw=Math.atan2(-nx-tx*tangent,-nz-tz*tangent);
            const before=rescues;let largestDrop=0,previous=ref;
            for(let frame=0;frame<Math.round(seconds/dt);frame++){
              host.update(dt,frame*dt);const q=host.pState.pos,sy=ctx.surfaceY(q.x,q.z,q.y);
              largestDrop=Math.max(largestDrop,previous-sy);previous=sy;
            }
            const q={id:t.id,edge,fraction,ref,tangent,run,frames:Math.round(seconds/dt),start:{...start},end:{...host.pState.pos},largestDrop,rescues:rescues-before};
            q.pass=largestDrop<=1.2+1e-7&&q.rescues===0;rows.push(q);if(!q.pass)failures.push(q);
          }
        }
      }
    }
  } finally {collision.rescue=original;host.input.forward=host.input.right=0;host.input.run=false;}
  return {rows,failures,pass:rows.length>0&&failures.length===0};
}
