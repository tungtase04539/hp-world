// NQCOLLIDE6: zero-margin tread/landing coverage using production movement.
import {createHash} from 'node:crypto';
import {removalWitness} from './collision_certificate.mjs';

const pose = p => ({x:p.x,y:p.y,z:p.z});
const directions = Array.from({length:8},(_,i)=>({x:Math.cos(i*Math.PI/4),z:Math.sin(i*Math.PI/4)}));
const at = (t,u,d,y) => ({x:t.frame.ox+u*Math.cos(t.frame.th)+d*Math.sin(t.frame.th),z:t.frame.oz-u*Math.sin(t.frame.th)+d*Math.cos(t.frame.th),y});
const axis = (a,b,step) => [...Array.from({length:Math.ceil((b-a)/step)},(_,i)=>a+i*step),b];
const inside = (t,p) => {
  const x=p.x-t.frame.ox,z=p.z-t.frame.oz,c=Math.cos(t.frame.th),s=Math.sin(t.frame.th),u=x*c-z*s,d=x*s+z*c;
  return u>=t.u0-1e-7&&u<=t.u1+1e-7&&t.rows.some(r=>d>=r.d0-1e-7&&d<=r.d1+1e-7&&Math.abs(r.y-p.y)<.25);
};

export function stairSurfaces(ctx) {
  const ids=new Set(ctx.b.info.campus.stairs.map(q=>q.id));
  return ctx.b.pend.terraces.filter(t=>ids.has(t.id)||t.rows.length>1||/_(landing|steps?)$/.test(t.id)||t.id==='detail_Y5_platform');
}
export const stairGroupId = id => id.replace(/_(lower|upper|landing|step|platform)$/,'');

export function stairShellBands(prepared) {
  const rows=[],failed=[];
  for(const t of stairSurfaces(prepared.ctx)){
    const row={id:t.id,columns:0,gaps:0};
    for(const r of t.rows)for(const u of [t.u0+.01,(t.u0+t.u1)/2,t.u1-.01]){
      const q=at(t,u,(r.d0+r.d1)/2,r.y),blocked=t.rows.map(r=>prepared.volume.hits({...q,y:r.y},.45).some(v=>/_shell_/.test(v.id)));
      const first=blocked.indexOf(true),last=blocked.lastIndexOf(true);row.columns++;
      if(first>=0&&!blocked.slice(first,last+1).every(Boolean)){row.gaps++;failed.push({id:t.id,point:q,blocked});}
    }
    rows.push(row);
  }
  return {rows,failed,pass:failed.length===0};
}

export function stairEdgeRoutes(ctx) {
  const routes=[];
  for(const id of ['S2','S8','S9'])for(const line of ['inner','centre','outer']){
    const a=ctx.b.pend.terraces.find(t=>t.id===id+'_lower'),b=ctx.b.pend.terraces.find(t=>t.id===id+'_upper');
    const u=t=>line==='inner'?t.u0+.001:line==='outer'?t.u1-.45:(t.u0+t.u1)/2;
    const point=(t,d,y)=>at(t,u(t),d,y),lo=a.rows[0].d0,hi=a.rows.at(-1).d1,ul=b.rows[0].d0,uh=b.rows.at(-1).d1,half=a.rows.at(-1).y,top=b.rows.at(-1).y;
    // S9's existing drum-side obstruction narrows the foot of the lower flight.
    // Clear that physical object before following its exposed inner edge.
    const centre=(t,d,y)=>at(t,(t.u0+t.u1)/2,d,y),entry=id==='S9'&&line==='inner'?2:.7,entryY=a.rows.find(r=>lo+entry<r.d1).y;
    const up=[centre(a,lo-.8,2.08),centre(a,lo+entry,entryY),point(a,lo+entry,entryY),point(a,hi-.01,half),point(a,hi+.65,half),point(b,ul-.65,half),point(b,ul+.01,b.rows[0].y),point(b,uh-.7,b.rows.at(-2).y),centre(b,uh-.7,b.rows.at(-2).y),centre(b,uh+.8,top)];
    routes.push({id:id+'_'+line+'_up',stair:id,line,points:up},{id:id+'_'+line+'_down',stair:id,line,points:up.slice().reverse()});
  }
  return routes;
}

export function stairLattice(prepared,{spacing=.1}={}) {
  const {ctx}=prepared,rows=[];
  const structural={...ctx,b:{...ctx.b,pend:{...ctx.b.pend,terraces:ctx.b.pend.terraces.filter(t=>!/^S\d+_(lower|upper|landing)$/.test(t.id)&&t.id!=='D9')}}};
  for(const t of stairSurfaces(ctx)){
    const seen=new Set(),points=[],exclusions={};let excluded=0;
    // NQCOLLIDE7: radius-offset samples must remain on narrow steps (Y5 is only .30 m wide).
    const widths=[...axis(t.u0,t.u1,spacing),...[t.u0+.45,t.u1-.45].filter(u=>u>=t.u0&&u<=t.u1)];
    for(const r of t.rows)for(const u of widths)for(const d of axis(r.d0,r.d1,spacing)){
      const p=at(t,u,d,r.y),key=[p.x,p.y,p.z].map(n=>n.toFixed(7)).join(',');if(seen.has(key))continue;seen.add(key);
      // Eligibility uses only the pre-existing floors and physical walls, never
      // the new player volumes: a collider regression cannot hide its own seed.
      const sy=ctx.surfaceY(p.x,p.z,p.y);
      const high=ctx.b.decks.yAt(p.x,p.z,p.y+.3)>4.5;
      const witness=removalWitness(structural,{...p,y:sy},.45),reason=Math.abs(sy-p.y)>.21?'no_tread_support':(!high&&ctx.block(p.x,p.z,.45))?'physical_collider':witness?.kind;
      if(reason){excluded++;exclusions[reason]=(exclusions[reason]??0)+1;continue;}
      p.y=sy;points.push(p);
    }
    rows.push({id:t.id,t,points,excluded,exclusions});
  }
  return rows;
}

export function underStairGroundProof(prepared) {
  const {ctx,host,volume}=prepared,rows=[],failed=[];
  for(const t of stairSurfaces(ctx).filter(t=>/^S\d+_(lower|upper)$/.test(t.id))){
    const first=t.rows[0],last=t.rows.at(-1),rise=(last.y-first.y)/(t.rows.length-1),row={id:t.id,points:0};
    for(const u of axis(t.u0,t.u1,.1))for(const d of axis(first.d0,last.d1,.1)){
      const start=at(t,u,d,2.08),underside=first.y-rise+(last.y-first.y+rise)*(d-first.d0)/(last.d1-first.d0)-.16,clearance=underside-start.y;
      if(clearance<.2||clearance>=1.9||ctx.block(start.x,start.z,.45)||ctx.surfaceY(start.x,start.z,start.y)>2.18)continue;
      row.points++;const blocked=!!volume?.hits(start,.45).length;
      host.place(start);const end=host.walk(0,0,1/60);
      if(!blocked||Math.abs(end.y-start.y)>.1||volume?.hits(end,.45).length)failed.push({id:t.id,start,end,clearance,blocked});
    }
    rows.push(row);
  }
  return {spacing:.1,rows,points:rows.reduce((n,r)=>n+r.points,0),failed,pass:failed.length===0};
}

export function zeroMarginStairSweep(prepared,{spacing=.1,directionFrames=30,walks=20,walkFrames=2000,seed=0x6c0111de}={}) {
  const {ctx,host}=prepared,surfaces=stairLattice(prepared,{spacing}),collision=ctx.world.landmarkCollision;
  const originalRescue=collision?.rescue;let rescues=0,state=seed>>>0;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  if(collision)collision.rescue=(...args)=>{const rescued=originalRescue(...args);if(rescued)rescues++;return rescued;};
  const report={spacing,radius:.45,directions:8,directionFrames,walks,walkFrames,seed,surfaces:[],random:[],stuck:[],treadLocked:[],rescueStates:[],rescuedMoves:[],frames:0};
  const step=(v,frame)=>{host.input.forward=1;host.input.right=0;host.input.run=false;host.cam.yaw=Math.atan2(-v.x,-v.z);host.update(1/60,frame/60);report.frames++;};
  const examine=(start,frames)=>{
    const attempts=[];
    for(const v of directions){host.place(start);const r0=rescues;let distance=0,treadChanged=false;
      for(let i=0;i<frames;i++){step(v,i);distance=Math.max(distance,Math.hypot(host.pState.pos.x-start.x,host.pState.pos.z-start.z));treadChanged ||= Math.abs(ctx.surfaceY(host.pState.pos.x,host.pState.pos.z,host.pState.pos.y)-start.y)>1e-5;}
      attempts.push({direction:v,end:pose(host.pState.pos),distance,treadChanged,rescues:rescues-r0});
    }
    return attempts;
  };
  try{
    for(const s of surfaces){
      const row={id:s.id,points:s.points.length,excluded:s.excluded,exclusions:s.exclusions,stuck:0,treadLocked:0,rescueStates:0};
      for(const start of s.points){
        const attempts=examine(start,directionFrames),free=attempts.some(a=>!a.rescues&&a.distance>.025);
        for(const attempt of attempts)if(attempt.rescues)report.rescuedMoves.push({surface:s.id,start,...attempt});
        // NQCOLLIDE7: sideways motion alone must not certify a tread-height wedge.
        // Overlapping landing/deck support (e.g. the J/A3 top) is flat walking room, not a tread.
        if(s.t.rows.length>1&&s.t.rows.some(r=>Math.abs(r.y-start.y)<1e-5)&&!attempts.some(a=>!a.rescues&&a.treadChanged)){row.treadLocked++;report.treadLocked.push({surface:s.id,start,attempts});}
        if(!free){const item={surface:s.id,start,attempts,hits:collision?.hits(start,.45).map(v=>v.id)??[]};
          if(attempts.some(a=>a.rescues)){row.rescueStates++;report.rescueStates.push(item);}else{row.stuck++;report.stuck.push(item);}}
      }
      report.surfaces.push(row);
    }
    const groups=new Map();
    for(const s of surfaces){const id=stairGroupId(s.id);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(s);}
    for(const [id,parts] of groups){
      const starts=parts.flatMap(s=>s.points),row={id,walks,frames:0,stuck:0,rescues:0,confinedTurns:0,confinementTrials:0,outsideFrames:0,outsideSamples:[]},trace=createHash('sha256');
      for(let n=0;n<walks;n++){
        host.place(starts[Math.floor(random()*starts.length)]);let v=directions[Math.floor(random()*8)],still=0;
        for(let frame=0;frame<walkFrames;frame++){
          const before=pose(host.pState.pos),next={x:before.x+v.x*.05,z:before.z+v.z*.05,y:before.y};next.y=ctx.surfaceY(next.x,next.z,next.y);
          if(frame%30===0||!parts.some(s=>inside(s.t,next))){
            const options=directions.filter(d=>{const p={x:before.x+d.x*.05,z:before.z+d.z*.05,y:before.y};p.y=ctx.surfaceY(p.x,p.z,p.y);return parts.some(s=>inside(s.t,p));});
            v=(options.length?options:directions)[Math.floor(random()*(options.length||8))];row.confinedTurns++;
          }
          // Choose a random direction whose actual collision/slide result stays
          // in this stair. Preview only rejects leaving the test domain; rescue
          // is always recorded as failure, never used to choose a nicer input.
          const r0=rescues,saved={vy:host.pState.vy,onGround:host.pState.onGround,yaw:host.pState.yaw};
          const offset=Math.floor(random()*8),choices=[v,...directions.slice(offset),...directions.slice(0,offset)];
          for(let trial=0;trial<choices.length;trial++){
            v=choices[trial];step(v,frame);
            if(rescues>r0||parts.some(s=>inside(s.t,host.pState.pos))||trial===choices.length-1)break;
            host.pState.pos.set(before.x,before.y,before.z);Object.assign(host.pState,saved);report.frames--;row.confinementTrials++;
          }
          const after=pose(host.pState.pos);row.frames++;row.rescues+=rescues-r0;
          if(!parts.some(s=>inside(s.t,after))){row.outsideFrames++;if(row.outsideSamples.length<5)row.outsideSamples.push({walk:n,frame,before,after});}
          trace.update(JSON.stringify(after));
          if(rescues>r0)report.rescueStates.push({surface:id,walk:n,frame,start:before,end:after});
          still=Math.hypot(after.x-before.x,after.z-before.z)<1e-6?still+1:0;
          if(still===30){
            const paused={vy:host.pState.vy,onGround:host.pState.onGround,yaw:host.pState.yaw},attempts=examine(after,directionFrames);
            host.pState.pos.set(after.x,after.y,after.z);Object.assign(host.pState,paused);
            if(!attempts.some(a=>!a.rescues&&a.distance>.025)){row.stuck++;report.stuck.push({surface:id,walk:n,frame,start:after,attempts});}
            v=directions[Math.floor(random()*8)];still=0;
          }
        }
      }
      row.traceSha=trace.digest('hex');report.random.push(row);
    }
  }finally{if(collision)collision.rescue=originalRescue;host.input.forward=0;}
  report.points=report.surfaces.reduce((n,s)=>n+s.points,0);
  report.pass=report.stuck.length===0&&report.treadLocked.length===0&&report.rescueStates.length===0&&report.rescuedMoves.length===0&&report.random.every(r=>r.outsideFrames===0);
  return report;
}
