// NQLINK1: plan-derived corridor graph; every directed edge runs production movement.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
await import('../../../tests/net/register.mjs');
const {prepare,followMovementRoute,stairRoutes}=await import('../nqcampus/collision_audit.mjs');
const {basis,at,uv,centre}=await import('../../../js/lm/thptnq_geometry.js');
export const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
export const frame=q=>{let f=basis(...q.yard_face);return uv(f,centre(q.poly))[1]>0?basis(q.yard_face[1],q.yard_face[0]):f;};
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const meet=(f,g,v)=>{const a=at(f,0,v),b=at(g,0,v);return at(f,cross([b[0]-a[0],b[1]-a[1]],g.u)/cross(f.u,g.u),v);};
const pose=(p,y)=>({x:p[0],z:p[1],y});
export function junctionRoutes(ctx,floor=1,inset=1.4){
  const E=ctx.E,cf=frame(E.D6),y=2.08+(floor?E.D7.upperFloor:0),rows=[];
  for(const [wing,junction] of [['D7','J1'],['D8','J2']]){
    const wf=frame(E[wing]),jf=frame(E[junction]),corner=meet(wf,jf,-inset);
    const points=[at(wf,wing==='D7'?4:wf.L-4,-inset),corner,at(jf,wing==='D7'?2.4:jf.L-2.4,-inset)].map(p=>pose(p,y));
    if(floor)points.push(pose(at(cf,wing==='D7'?cf.L-.95:.95,-inset),7.08));
    else {
      // D6 ground is a closed room block, without an authored veranda. Its
      // public ground route is the existing yard frontage, not the room shell.
      points.push(pose(at(jf,jf.L*(wing==='D7'?.3:.7),-inset),y));
      points.push(pose(at(jf,jf.L*(wing==='D7'?.3:.7),1.3),y));
      points.push(pose(at(cf,wing==='D7'?cf.L-1:1,1.3),y));
    }
    rows.push({id:wing+'_'+junction+'_D6_L'+(floor+1),wing,junction,floor,points});
  }
  return rows;
}
export function walkGraph(prepared){
  const {ctx,host}=prepared,E=ctx.E,nodes=[],edges=[],routes=[];
  const addNode=(id,p,floor)=>{nodes.push({id,...p,floor});return id;};
  const addEdge=(a,b,points,kind)=>{edges.push({a,b,kind,points});};
  for(const floor of [0,1]){
    const y=2.08+(floor?4.05:0),cf=frame(E.D6);
    for(const wing of ['D7','D8']){
      const f=frame(E[wing]);
      for(let bay=0;bay<E[wing].bays;bay++){
        const id=`${wing}_L${floor+1}_bay${bay}`,p=pose(at(f,(bay+.5)*f.L/E[wing].bays,-1.4),y);addNode(id,p,floor);
        if(bay)addEdge(`${wing}_L${floor+1}_bay${bay-1}`,id,[nodes.at(-2),p],'veranda');
      }
    }
    for(let bay=0;bay<9;bay++){
      const id=`D6_L${floor+1}_bay${bay}`,p=pose(at(cf,(bay+.5)*cf.L/9,floor?-1.4:1.3),floor?7.08:2.08);if(!floor)p.y=ctx.surfaceY(p.x,p.z,p.y);addNode(id,p,floor);
      if(bay)addEdge(`D6_L${floor+1}_bay${bay-1}`,id,[nodes.at(-2),p],floor?'D6 upper floor':'D6 yard frontage');
    }
    for(const route of junctionRoutes(ctx,floor)){
      const {wing,junction,points}=route,wingBay=wing==='D7'?0:12,d6Bay=wing==='D7'?8:0;
      const a=nodes.find(n=>n.id===`${wing}_L${floor+1}_bay${wingBay}`),b=nodes.find(n=>n.id===`D6_L${floor+1}_bay${d6Bay}`);
      const corner=addNode(`${junction}_L${floor+1}_corner`,points[1],floor),landing=addNode(`${junction}_L${floor+1}_landing`,points[2],floor);
      addEdge(a.id,corner,[a,points[1]],'wing junction');addEdge(corner,landing,[points[1],points[2]],'connector');
      addEdge(landing,b.id,[...points.slice(2),b],floor?'A3 steps':'yard frontage');routes.push(route);
    }
  }
  // Public ground-floor bypass through the arcade and yard. Keep these
  // separate from the direct corridor edges: the old upper break could be
  // bypassed only by going downstairs, across the yard, and up another stair.
  for(const wing of ['D7','D8']){
    const f=frame(E[wing]),cf=frame(E.D6),bay=wing==='D7'?0:12,d6Bay=wing==='D7'?8:0;
    const a=nodes.find(n=>n.id===`${wing}_L1_bay${bay}`),b=nodes.find(n=>n.id===`D6_L1_bay${d6Bay}`);
    const outside=pose(at(f,(bay+.5)*f.L/13,1.3),2.08);
    const corner=pose(at(cf,wing==='D7'?cf.L+2:-2,1.3),2.08);
    addEdge(a.id,b.id,[a,outside,corner,b],'courtyard bypass');
  }
  for(const route of stairRoutes(ctx).filter(r=>r.id.endsWith('_up'))){
    const stair=route.id.slice(0,-3),wing=stair==='S9'?'D8':'D7',points=route.points,ids=[];
    for(let i=0;i<points.length;i++)ids.push(addNode(`${stair}_pose${i}`,points[i],i===0?0:i===points.length-1?1:'stair'));
    for(let i=1;i<points.length;i++)addEdge(ids[i-1],ids[i],[points[i-1],points[i]],'stair');
    for(const [floor,i] of [[0,0],[1,points.length-1]]){
      const near=nodes.filter(n=>n.id.startsWith(wing+'_L'+(floor+1))).sort((a,b)=>Math.hypot(a.x-points[i].x,a.z-points[i].z)-Math.hypot(b.x-points[i].x,b.z-points[i].z))[0];
      addEdge(near.id,ids[i],[near,points[i]],'stair entrance');
    }
  }
  let rescues=0;const lc=ctx.world.landmarkCollision,old=lc.rescue;
  lc.rescue=(...a)=>{const r=old(...a);if(r)rescues++;return r;};
  try{for(const e of edges){e.runs=[];for(const direction of ['forward','reverse']){
    const before=rescues,points=direction==='forward'?e.points:e.points.slice().reverse();
    const r=followMovementRoute(host,points,{secondsPerLeg:25,tolerance:.06});
    const blockers=[];if(!r.pass){const end=r.end,t=r.legs.at(-1).target,d=Math.hypot(t.x-end.x,t.z-end.z),x=end.x+(t.x-end.x)/d*.08,z=end.z+(t.z-end.z)/d*.08;
      blockers.push(...prepared.volume.hits({x,z,y:end.y},.45).map(v=>v.id));if(ctx.surfaceY(x,z,end.y)<end.y-1.2)blockers.push('missing floor / drop guard');}
    e.runs.push({direction,pass:r.pass&&rescues===before,rescues:rescues-before,frames:r.frames,end:r.end,blockers});
  }e.pass=e.runs.every(r=>r.pass);}}finally{lc.rescue=old;}
  const components=(selected,includeYard=true)=>{const pending=new Set(selected.map(n=>n.id)),groups=[];while(pending.size){const todo=[pending.values().next().value],group=[];pending.delete(todo[0]);while(todo.length){const n=todo.pop();group.push(n);for(const e of edges)if(e.pass&&(includeYard||e.kind!=='courtyard bypass')){const other=e.a===n?e.b:e.b===n?e.a:null;if(pending.delete(other))todo.push(other);}}groups.push(group);}return groups;};
  return {tier:ctx.b.k.tier,sourceSha:host.sourceSha,nodes,edges,components:{ground:components(nodes.filter(n=>n.floor===0)),upper:components(nodes.filter(n=>n.floor===1)),all:components(nodes)},directCorridorComponents:{ground:components(nodes.filter(n=>n.floor===0),false),upper:components(nodes.filter(n=>n.floor===1),false)},rescues,routes,excluded:[{id:'D1',reason:'No upper veranda emitted; closed hall shell.'},{id:'D4',reason:'Street loggia closed by prior owner-directed collision policy; no authored connecting stair. Requires a separate access decision.'}]};
}
export async function audit(root=process.env.TEST_TARGET_ROOT||ROOT){return walkGraph(await prepare(root));}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const r=await audit();const out=process.argv[2];if(out)fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');console.log('NQLINK1_GRAPH '+JSON.stringify({tier:r.tier,components:Object.fromEntries(Object.entries(r.components).map(([k,v])=>[k,v.length])),nodes:r.nodes.length,edges:r.edges.length,failed:r.edges.filter(e=>!e.pass).map(e=>({a:e.a,b:e.b,runs:e.runs})),rescues:r.rescues}));}
